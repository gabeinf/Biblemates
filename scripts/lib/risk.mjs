// Risk tiers for the auto-merge gate. One definition, imported by gate.yml, queue.mjs and steward.mjs.
//   safe        → the gate arms auto-merge once the required checks pass
//   needs-human → auto-merge is never enabled; Gabe reviews and merges
// Input is data from `gh api repos/{repo}/pulls/{n}/files`; nothing here reads or runs PR code.

// '**/' = any directory prefix (or none), '**' = anything, '*' = within one path segment.
export const globRe = (g) =>
  new RegExp(
    `^${g
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*\//g, '\0')
      .replace(/\*\*/g, '\u0001')
      .replace(/\*/g, '[^/]*')
      .replace(/\0/g, '(?:.*/)?')
      .replace(/\u0001/g, '.*')}$`,
    's', // dotAll: a newline in a file name must not slip past `**`
  )

// What the repo's own automation and process run on.
const PROCESS = [
  '.github/**',
  'scripts/**',
  '.claude/**',
  'CLAUDE.md',
  'AGENTS.md',
  'package.json',
  'playwright.config.ts',
  'supabase/**',
  'apps/server/**',
]
// What changes what `verify` measures, or how deps and builds resolve.
const VERIFY_AND_BUILD = [
  '**/package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '**/.npmrc',
  '**/tsconfig*.json',
  '**/jest.config.*',
  'apps/mobile/jest.*', // setup files (jest.setup.ts ...) decide what tests see
  'apps/mobile/eslint.config.js',
  'apps/mobile/babel.config.js',
  'apps/mobile/metro.config.js',
  'app.json',
  'apps/mobile/app.json',
  'apps/mobile/eas.json',
  'apps/mobile/ios/**',
  'apps/mobile/android/**',
]
// Auth, payments, subscriptions, paywall, account deletion. A `.test.` sibling of any file listed
// without a glob is risky too (see `bare` in ruleFor).
const S = 'apps/mobile/src'
const FLOWS = [
  `${S}/app/(auth)/_layout.tsx`,
  `${S}/app/(auth)/sign-in.tsx`,
  `${S}/app/(main)/paywall.tsx`,
  `${S}/app/(main)/profile.tsx`, // hosts sign-out and account deletion
  `${S}/providers/auth-provider.tsx`,
  `${S}/hooks/use-auth-context.tsx`,
  `${S}/hooks/use-paywall.ts`,
  `${S}/lib/purchases.ts`,
  `${S}/lib/paywall.ts`,
  `${S}/lib/superwall.tsx`,
  `${S}/lib/superwall.web.tsx`,
  `${S}/lib/supabase.ts`, // the auth client
  `${S}/lib/trial-reminder.ts`,
  `${S}/lib/onboarding-signup.ts`,
  `${S}/components/Paywall.tsx`,
  `${S}/services/profile.ts`, // deleteAccount()
  'superwall/**',
]
// Catches renames and new files: case-insensitive word match on path segments (camelCase and
// separators split words). docs/ and design/ only describe these flows, they don't change them.
const KEYWORDS =
  /-(?:auth(?:entication|orization)?|sign-in|sign-up|purchases?|paywalls?|superwall|subscriptions?|entitlements?|revenue-?cat|billing|delete-account|account-deletion)-/
// Onboarding step screens are normal builder work; `(auth)` there is only a route group name.
const ONBOARDING_STEP = new RegExp(
  `^${S.replace(/\//g, '\\/')}/(?:app/\\(auth\\)/onboarding/\\d+|__tests__/onboarding-\\d+)(?:\\.test)?\\.tsx$`,
)

const risky = [...PROCESS, ...VERIFY_AND_BUILD, ...FLOWS].map((g) => [g, globRe(g)])
const words = (p) =>
  `-${p
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}-`

/** The first rule a path trips, or null when it is safe. */
export function ruleFor(path) {
  const bare = path.replace(/\.test(\.[a-z]+)$/, '$1')
  const hit = risky.find(([, re]) => re.test(path) || re.test(bare))
  if (hit) return hit[0]
  if (/^(docs|design)\//.test(path) || ONBOARDING_STEP.test(path)) return null
  return KEYWORDS.test(words(path)) ? 'keyword: auth/payments/paywall' : null
}

/**
 * files: [{ path, previous_filename? }] from the pulls/files API.
 * pr: { headRepo, baseRepo, fileCount } (fileCount = the PR's changed_files).
 * Both the new path and the old path of a rename are checked.
 */
export function classify(files, pr) {
  const reasons = []
  if (pr.headRepo !== pr.baseRepo)
    reasons.push({ path: '(pull request)', rule: 'fork or unknown head repository' })
  if (pr.fileCount >= 3000 || files.length < pr.fileCount)
    reasons.push({
      path: '(file list)',
      rule: 'file list truncated or >= 3000 files: cannot be sure',
    })
  for (const f of files)
    for (const path of new Set([f.path, f.previous_filename].filter(Boolean))) {
      const rule = ruleFor(path)
      if (rule) reasons.push({ path, rule })
    }
  return { tier: reasons.length ? 'needs-human' : 'safe', reasons }
}

export const hasNeedsHuman = (pr) => pr.labels.some((l) => l.name === 'needs-human')
