// EAS `eas-build-post-install` guard: a production build with a missing or dev-only EXPO_PUBLIC_* value
// fails here, on the build server, instead of shipping an app that only breaks on a device.
// Prints variable names only, never values. No-op unless EAS_BUILD_PROFILE=production.
import { fileURLToPath } from 'node:url'

const PRIVATE_HOST =
  /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|.*\.local)$/i

function httpsHost(value) {
  try {
    const u = new URL(value ?? '')
    return u.protocol === 'https:' ? u.hostname : null
  } catch {
    return null
  }
}

const publicHttps = (v) => {
  const host = httpsHost(v)
  return host !== null && !PRIVATE_HOST.test(host)
}

const RULES = [
  [
    'EXPO_PUBLIC_SUPABASE_URL',
    publicHttps,
    'a public https:// URL (no localhost, LAN or .local host)',
  ],
  [
    'EXPO_PUBLIC_SERVER_URL',
    publicHttps,
    'a public https:// URL (no localhost, LAN or .local host)',
  ],
  ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', (v) => !!v?.trim(), 'set'],
  [
    'EXPO_PUBLIC_REVENUECAT_API_KEY',
    (v) => !!v?.startsWith('appl_'),
    'a RevenueCat iOS key starting with appl_',
  ],
  ['EXPO_PUBLIC_PRIVACY_URL', (v) => httpsHost(v) !== null, 'an https:// URL'],
]

export function checkReleaseEnv(env) {
  if (env.EAS_BUILD_PROFILE !== 'production') return []
  return RULES.filter(([name, ok]) => !ok(env[name])).map(
    ([name, , need]) => `${name} must be ${need}`,
  )
}

/** What a build can do without, but should not by accident. */
export const releaseWarnings = (env) =>
  env.EAS_BUILD_PROFILE === 'production' && !env.EXPO_PUBLIC_SENTRY_DSN?.trim()
    ? ['EXPO_PUBLIC_SENTRY_DSN is not set: this build sends no crash reports']
    : []

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const w of releaseWarnings(process.env)) console.warn(`Warning: ${w}`)
  const problems = checkReleaseEnv(process.env)
  if (problems.length) {
    console.error('Release env check failed:\n' + problems.map((p) => `  - ${p}`).join('\n'))
    console.error(
      'Fix the EAS "production" environment (eas env:list --environment production); see docs/release.md.',
    )
    process.exit(1)
  }
}
