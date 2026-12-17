// Trusted gate (runs from .github/workflows/gate.yml on pull_request_target, default branch only).
// Reads the PR as DATA through the API, never checks out or runs PR code. Decides the risk tier,
// writes labels + one comment + the `gate` check run, and tells the `arm` job whether to enable
// auto-merge (that job alone holds MERGE_BOT_TOKEN). See docs: pull_request_target, check runs.
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { findOverlap, sharedMatcher } from './guidelines.mjs'
import { classify } from './lib/risk.mjs'

const MARK = '<!-- gate:needs-human -->'

/**
 * tier: 'safe' | 'needs-human'. labelled: PR has needs-human. byBot: the bot applied it.
 * Returns the label/merge actions. A human-applied label is a hold: never arm, never remove it.
 */
export function decide({ tier, labelled, byBot, draft }) {
  const hold = tier === 'needs-human' || (labelled && !byBot)
  return {
    addNeedsHuman: tier === 'needs-human' && !labelled,
    removeNeedsHuman: !hold && labelled,
    arm: !hold && !draft,
    disarm: hold || draft, // remove gate:pass and turn auto-merge off
  }
}

export function commentBody({ tier, reasons }) {
  if (tier === 'safe') return `${MARK}\n**gate:** no risky paths now, this PR is on the safe tier.`
  const rows = reasons.map((r) => `- \`${clean(r.path)}\` (${r.rule})`).join('\n')
  return `${MARK}\n**gate: needs-human.** Auto-merge is off for this PR; a human reviews and merges it.\n\n${rows}`
}

const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', maxBuffer: 1 << 28 })
const ghJson = (...a) => JSON.parse(gh(...a))
const clean = (s) => s.replace(/[`\r\n]/g, '?') // paths go into a PR comment
const quiet = (f) => {
  try {
    f()
  } catch {} // e.g. label already there, auto-merge not enabled
}

function main() {
  const {
    PR: n,
    GITHUB_REPOSITORY: repo,
    GITHUB_OUTPUT: out,
    GITHUB_STEP_SUMMARY: summary,
  } = process.env
  const api = `repos/${repo}`
  const pr = ghJson('api', `${api}/pulls/${n}`)
  const sha = pr.head.sha
  const files = gh(
    'api',
    '--paginate',
    `${api}/pulls/${n}/files`,
    '--jq',
    '.[] | {path: .filename, previous_filename}',
  )
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
  const { tier, reasons } = classify(files, {
    headRepo: pr.head.repo?.full_name ?? null,
    baseRepo: pr.base.repo.full_name,
    fileCount: pr.changed_files,
  })

  const labelled = pr.labels.some((l) => l.name === 'needs-human')
  const lastLabeler = ghJson('api', '--paginate', '--slurp', `${api}/issues/${n}/events`)
    .flat()
    .filter((e) => e.event === 'labeled' && e.label?.name === 'needs-human')
    .at(-1)?.actor?.login
  const act = decide({
    tier,
    labelled,
    byBot: lastLabeler === 'github-actions[bot]',
    draft: pr.draft,
  })

  const label = (verb, name) => gh('pr', 'edit', n, verb, name, '--repo', repo)
  if (act.addNeedsHuman) {
    quiet(() =>
      gh(
        'label',
        'create',
        'needs-human',
        '--color',
        'D93F0B',
        '--description',
        'Risky paths: a human reviews and merges',
        '--repo',
        repo,
      ),
    )
    label('--add-label', 'needs-human')
  }
  if (act.removeNeedsHuman) label('--remove-label', 'needs-human')
  if (act.disarm) {
    quiet(() => label('--remove-label', 'gate:pass'))
    quiet(() => gh('pr', 'merge', n, '--disable-auto', '--repo', repo)) // errors when it was never on
    // Fail closed: never report `gate` on a held PR that still has auto-merge or gate:pass.
    const after = ghJson(
      'api',
      `${api}/pulls/${n}`,
      '--jq',
      '{a: .auto_merge, l: [.labels[].name]}',
    )
    if (after.a || after.l.includes('gate:pass'))
      throw new Error(`could not disarm #${n} (auto_merge=${Boolean(after.a)}); not reporting gate`)
  }
  if (act.arm) {
    quiet(() =>
      gh(
        'label',
        'create',
        'gate:pass',
        '--color',
        '0E8A16',
        '--description',
        'Safe tier: auto-merge armed',
        '--repo',
        repo,
      ),
    )
    label('--add-label', 'gate:pass')
  }

  // One comment, edited in place.
  const mine = ghJson('api', '--paginate', '--slurp', `${api}/issues/${n}/comments`)
    .flat()
    .find((c) => c.body?.startsWith(MARK))
  const body = commentBody({ tier, reasons })
  if (mine) {
    if (mine.body !== body)
      gh('api', '-X', 'PATCH', `${api}/issues/comments/${mine.id}`, '-f', `body=${body}`)
  } else if (tier === 'needs-human') gh('api', `${api}/issues/${n}/comments`, '-f', `body=${body}`)

  // The overlap label is a write, so it lives here, not in the unprivileged guidelines job.
  // Best effort: a failure here must not stop the `gate` check from being reported.
  quiet(() => {
    const others = ghJson(
      'pr',
      'list',
      '--repo',
      repo,
      '--state',
      'open',
      '--limit',
      '200',
      '--json',
      'number,files',
    ).map((p) => ({ number: p.number, files: p.files.map((f) => f.path) }))
    const isShared = sharedMatcher(
      readFileSync(new URL('../.claude/skills/clear-issues/SKILL.md', import.meta.url), 'utf8'),
    )
    const { overlaps } = findOverlap(
      { number: Number(n), files: files.map((f) => f.path) },
      others,
      isShared,
    )
    if (overlaps.length)
      quiet(() =>
        gh(
          'label',
          'create',
          'overlap',
          '--color',
          'FBCA04',
          '--description',
          'Touches files of another open PR',
          '--repo',
          repo,
        ),
      )
    quiet(() => label(overlaps.length ? '--add-label' : '--remove-label', 'overlap'))
  })

  // Stale-SHA race: a push during the run means a newer run owns this PR. Report nothing for old SHAs.
  const now = ghJson('api', `${api}/pulls/${n}`).head.sha
  const stale = now !== sha
  if (!stale)
    gh(
      'api',
      `${api}/check-runs`,
      '-f',
      'name=gate',
      '-f',
      `head_sha=${sha}`,
      '-f',
      'status=completed',
      '-f',
      'conclusion=success',
      '-f',
      `output[title]=${tier}`,
      '-f',
      `output[summary]=${tier === 'safe' ? 'Safe tier.' : 'Needs a human: auto-merge not armed.'}\n${reasons.map((r) => `- ${r.path} (${r.rule})`).join('\n')}`,
    )
  const armNow = act.arm && !stale
  console.log(`gate: #${n} ${tier}${stale ? ' (head moved, bailing)' : ''}, arm=${armNow}`)
  if (summary)
    appendFileSync(
      summary,
      `gate: ${tier}\n${reasons.map((r) => `- ${r.path} (${r.rule})`).join('\n')}\n`,
    )
  if (out) appendFileSync(out, `arm=${armNow}\nsha=${sha}\n`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
