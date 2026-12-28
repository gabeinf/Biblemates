// `pnpm testflight:check`: what is still missing before a TestFlight build, with the next step for each. docs/testflight.md.
// It only reads (the database in a read-only transaction) and prints names, never a value: what a command says when it fails is
// left out too, since it can hold one.
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkReleaseEnv, releaseWarnings } from './check-release-env.mjs'

const root = join(fileURLToPath(import.meta.url), '../..')
const SUPABASE = ['--yes', 'supabase@latest']
const FUNCTIONS = ['push', 'daily-reminder', 'revenuecat']
const SECRETS = ['FUNCTION_SECRET', 'REVENUECAT_WEBHOOK_AUTH']
const GUIDE = 'docs/release.md'

// ---------------------------------------------------------------- what the answers mean (tested without any service)

/** Not the same as "missing": setting a secret again would break what uses the old one. */
const NO_ANSWER = 'Supabase did not answer this one: run this again'
const check = (name, ok, next) => ({ name, ok: !!ok, next })

/** `eas env:list`: NAME=value lines. A hidden value is all stars: it exists, and that is all there is to know. */
export function readEnv(out) {
  const env = {}
  for (const line of out.split('\n')) {
    const m = /^\s*([A-Z][A-Z0-9_]*)=(.*)$/.exec(line)
    if (m) env[m[1]] = m[2].trim()
  }
  return env
}
const hidden = (v) => /^\*+/.test(v ?? '')

export function envChecks(env) {
  const NEXT = `cd apps/mobile && eas env:list --environment production, then ${GUIDE}, section 1`
  const release = { ...env, EAS_BUILD_PROFILE: 'production' }
  const wrong = checkReleaseEnv(release).filter((p) => !hidden(env[p.split(' ')[0]]))
  return [
    check('EAS production variables', !wrong.length, `${wrong.join('; ')}. ${NEXT}`),
    check(
      'Crash reports (Sentry key)',
      !releaseWarnings(release).length,
      `EXPO_PUBLIC_SENTRY_DSN is not set. ${NEXT}`,
    ),
  ]
}

export function migrationCheck(files, applied) {
  const missing = files.map((f) => f.split('_')[0]).filter((v) => !applied.map(String).includes(v))
  return check(
    'Database migrations',
    !missing.length,
    `${missing.length} not applied, the first is ${missing[0]}: npx supabase@latest db push --remote --include-seed`,
  )
}

/** `changed`: when the function's code last changed, in ms. `updated_at` is ms in some versions of the tool and a date in others. */
export function functionCheck(name, deployed, changed) {
  const next = `npx supabase@latest functions deploy ${name} --no-verify-jwt`
  if (!deployed) return check(`Function ${name}`, false, NO_ANSWER)
  const f = deployed.find((d) => (d.slug ?? d.name) === name)
  if (!f) return check(`Function ${name}`, false, `not deployed: ${next}`)
  if (f.verify_jwt === true)
    return check(`Function ${name}`, false, `it refuses its callers: ${next}`)
  const at = typeof f.updated_at === 'number' ? f.updated_at : Date.parse(f.updated_at)
  return check(`Function ${name}`, !(at < changed), `older than its code: ${next}`)
}

export const secretCheck = (name, there) =>
  check(
    `Secret ${name}`,
    there?.some((s) => s.name === name),
    there ? `not set: ${GUIDE}, section 1` : NO_ANSWER,
  )

/** The ids that must be the same in the paywall, in the app and in the guide that says what to type into the dashboards. */
export function idCheck({ config, lock, gate, guide }) {
  const ids = [
    ...[...config.matchAll(/"(com\.[\w.]+)"/g)].map((m) => m[1]),
    /name: "([^"]+)"/.exec(config)?.[1],
    JSON.parse(lock).paywalls?.pro?.ios?.paywallId,
    /showPaywall\('(\w+)'/.exec(gate)?.[1],
  ]
  const missing = ids.filter((id) => !id || !guide.includes(id))
  return check(
    'Product and paywall ids',
    ids.length >= 5 && !missing.length,
    `not the same in superwall/, the app and ${GUIDE}: ${missing.map((m) => m ?? 'one was not found').join(', ')}`,
  )
}

export function contentChecks(row) {
  const next = 'docs/content.md, "A month, in this order"'
  return [
    check(
      'app_config: install_url',
      row.install_url,
      'Supabase → Table Editor → app_config: the TestFlight public link. Until then invites carry only the code',
    ),
    check(
      'app_config: help_email',
      row.help_email,
      'Supabase → Table Editor → app_config. Until then "Get help" is hidden',
    ),
    check(
      'Quests for the next 14 days',
      !row.gaps?.length,
      `nothing published for ${row.gaps?.length} of them, from ${row.gaps?.[0]} (the app plays its own): ${next}`,
    ),
    check('A season', row.season, `none is running or about to: ${next}`),
    check(
      'A circle study nobody has begun',
      row.study,
      `every published one is in use (circles repeat the oldest): ${next}`,
    ),
  ]
}

/** A day's row counts for two days. */
export const CONTENT_SQL = `select
  (select install_url <> '' from public.app_config) as install_url,
  (select help_email <> '' from public.app_config) as help_email,
  (select coalesce(json_agg(d::date order by d), '[]') from generate_series(current_date, current_date + 13, interval '1 day') d
    where not exists (select 1 from public.content_daily c where c.status = 'published' and c.day between d::date - 1 and d::date)) as gaps,
  exists (select 1 from public.seasons where status = 'published' and ends > now() and starts < now() + interval '14 days') as season,
  exists (select 1 from public.studies s where s.status = 'published' and coalesce(s.from_date <= current_date, true)
    and not exists (select 1 from public.circle_studies c where c.study_id = s.id)) as study`

/** The rows in what \`db query -o json\` prints: a list, or a list inside an object. */
export function readRows(out) {
  const from = out.search(/[[{]/)
  if (from < 0) return null
  try {
    const v = JSON.parse(out.slice(from, Math.max(out.lastIndexOf(']'), out.lastIndexOf('}')) + 1))
    return Array.isArray(v) ? v : (Object.values(v).find(Array.isArray) ?? null)
  } catch {
    return null
  }
}

/** Nothing can see these from here. */
export const BY_HAND = [
  'Supabase → Authentication → Emails → SMTP settings: your own SMTP is on? Without it codes and confirmations reach only the project’s own team.',
  'Supabase → Authentication → Emails → Templates → Reset password: it shows {{ .Token }} and has no link? The code has 6 digits (Sign In / Providers → Email)?',
  'App Store Connect → Business: the Paid Apps Agreement is Active? Without it there are no prices.',
  'RevenueCat → Integrations → Webhooks: it sends production and sandbox events, and its test event answers 200?',
  'Superwall → Campaigns: one campaign on pro_gate, everyone, paywall at 100%, not paused? Without it nobody gets in.',
  'The chat server was deployed from this commit?',
]

// ---------------------------------------------------------------- asking

function run(cmd, args, cwd = root) {
  const r = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    timeout: 90_000,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  return r.status === 0 ? r.stdout : null
}
const read = (path) => readFileSync(join(root, path), 'utf8')
const query = (sql) => {
  const out = run('npx', [...SUPABASE, 'db', 'query', '--remote', '--read-only', '-o', 'json', sql])
  return out && readRows(out)
}

function gitChecks() {
  const head = run('git', ['rev-parse', 'HEAD'])?.trim()
  const master = run('git', ['ls-remote', 'origin', 'refs/heads/master'])?.split(/\s/)[0]
  return [
    check(
      'Git: nothing uncommitted',
      run('git', ['status', '--porcelain']) === '',
      'git status, then commit or put it away: EAS builds what is on this computer',
    ),
    check('Git: on the newest master', head && head === master, 'git switch master && git pull'),
  ]
}

async function easChecks() {
  const mobile = join(root, 'apps/mobile')
  if (run('eas', ['whoami'], mobile) === null)
    return [
      check(
        'Signed in to EAS',
        false,
        'npm install -g eas-cli && eas login, then run this again: the variables and the server are checked with it',
      ),
    ]
  const out = run('eas', ['env:list', '--environment', 'production', '--format', 'short'], mobile)
  if (out === null)
    return [
      check('Signed in to EAS', true),
      check('EAS production variables', false, 'EAS did not answer: run this again'),
    ]
  const env = readEnv(out)
  const server = env.EXPO_PUBLIC_SERVER_URL?.replace(/\/+$/, '')
  const healthy = await fetch(`${server}/health`, { signal: AbortSignal.timeout(20_000) })
    .then((r) => r.json())
    .then(
      (b) => b.ok === true,
      () => false,
    )
  return [
    check('Signed in to EAS', true),
    ...envChecks(env),
    check(
      'Chat server /health',
      healthy,
      hidden(server)
        ? 'its address is hidden in EAS: open <server>/health yourself'
        : `it does not answer: ${GUIDE}, section 3`,
    ),
  ]
}

function supabaseChecks() {
  const applied = query('select version from supabase_migrations.schema_migrations')
  if (!applied)
    return [
      check(
        'Supabase',
        false,
        'it did not answer: npx supabase@latest login, then npx supabase@latest link, then run this again',
      ),
    ]
  const list = (what) => readRows(run('npx', [...SUPABASE, what, 'list', '-o', 'json']) ?? '')
  const functions = list('functions')
  const secrets = list('secrets')
  const migrations = migrationCheck(
    readdirSync(join(root, 'supabase/migrations'))
      .filter((f) => f.endsWith('.sql'))
      .sort(),
    applied.map((r) => r.version),
  )
  // The questions are about tables that the migrations make.
  const content = migrations.ok ? query(CONTENT_SQL)?.[0] : undefined
  return [
    migrations,
    ...FUNCTIONS.map((f) =>
      functionCheck(
        f,
        functions,
        1000 *
          Number(
            run('git', [
              'log',
              '-1',
              '--format=%ct',
              '--',
              `supabase/functions/${f}`,
              'supabase/functions/_shared',
            ]),
          ),
      ),
    ),
    ...SECRETS.map((s) => secretCheck(s, secrets)),
    ...(content
      ? contentChecks(content)
      : [
          check(
            'Content and app_config',
            false,
            migrations.ok
              ? 'the database did not answer: run this again'
              : 'apply the migrations first, then run this again',
          ),
        ]),
  ]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(
    'Asking git, EAS, the chat server and Supabase. Nothing is changed. This takes a minute.\n',
  )
  const results = [
    ...gitChecks(),
    idCheck({
      config: read('superwall/paywalls/pro/config.ts'),
      lock: read('superwall/superwall.lock'),
      gate: read('apps/mobile/src/components/ProGate.tsx'),
      guide: read(GUIDE),
    }),
    ...(await easChecks()),
    ...supabaseChecks(),
  ]
  for (const { name, ok, next } of results)
    console.log(ok ? `✅ ${name}` : `❌ ${name}\n   → ${next}`)
  console.log('\nLook at these yourself:')
  for (const q of BY_HAND) console.log(`❔ ${q}`)
  const open = results.filter((r) => !r.ok).length
  console.log(open ? `\n${open} to do.` : `\nAll green. Next: docs/testflight.md, step 3.`)
  process.exitCode = open ? 1 : 0
}
