import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classify, globRe, ruleFor } from './risk.mjs'

const pr = { headRepo: 'o/r', baseRepo: 'o/r', fileCount: 1 }
const run = (files, over = {}) =>
  classify(
    files.map((f) => (typeof f === 'string' ? { path: f } : f)),
    { ...pr, fileCount: files.length, ...over },
  )

test('globRe: ** crosses directories, * does not, **/ may be empty', () => {
  assert.ok(globRe('a/**').test('a/b/c.ts'))
  assert.ok(!globRe('a/*.ts').test('a/b/c.ts'))
  assert.ok(globRe('**/tsconfig*.json').test('tsconfig.json'))
  assert.ok(globRe('**/tsconfig*.json').test('apps/x/tsconfig.base.json'))
})
test('a pure safe PR is safe', () => {
  const r = run([
    'docs/specs/onboarding.md',
    'design/x.png',
    'e2e/screens.spec.ts',
    'apps/mobile/src/components/Stars.tsx',
    'apps/mobile/src/lib/streak.ts',
    'packages/shared/src/a.ts',
  ])
  assert.deepEqual(r, { tier: 'safe', reasons: [] })
})
test('process paths are risky', () => {
  for (const p of [
    '.github/workflows/verify.yml',
    'scripts/queue.mjs',
    '.claude/skills/x/SKILL.md',
    'CLAUDE.md',
    'AGENTS.md',
    'package.json',
    'playwright.config.ts',
    'supabase/migrations/1.sql',
    'apps/server/src/index.ts',
  ])
    assert.equal(run([p]).tier, 'needs-human', p)
})
test('paths that change what verify measures or how deps resolve are risky', () => {
  for (const p of [
    'apps/mobile/package.json',
    'packages/shared/package.json',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    '.npmrc',
    'apps/mobile/tsconfig.json',
    'tsconfig.base.json',
    'apps/mobile/jest.config.js',
    'apps/mobile/jest.setup.ts',
    'apps/mobile/eslint.config.js',
    'apps/mobile/babel.config.js',
    'apps/mobile/metro.config.js',
    'app.json',
    'apps/mobile/app.json',
    'apps/mobile/eas.json',
    'apps/mobile/ios/Biblemates/Biblemates.entitlements',
    'apps/mobile/android/app/build.gradle',
  ])
    assert.equal(run([p]).tier, 'needs-human', p)
})
test('auth, payments, paywall and account-deletion paths are risky, tests included', () => {
  for (const p of [
    'apps/mobile/src/app/(auth)/_layout.tsx',
    'apps/mobile/src/app/(auth)/sign-in.tsx',
    'apps/mobile/src/app/(main)/paywall.tsx',
    'apps/mobile/src/providers/auth-provider.tsx',
    'apps/mobile/src/lib/purchases.ts',
    'apps/mobile/src/lib/purchases.test.ts',
    'apps/mobile/src/app/(main)/profile.test.tsx',
    'apps/mobile/src/services/profile.ts',
    'apps/mobile/src/__tests__/delete-account.test.tsx',
    'superwall/paywalls/pro/index.tsx',
    // keyword catches renames and new files
    'apps/mobile/src/lib/RevenueCatClient.ts',
    'apps/mobile/src/hooks/useSubscription.ts',
    'apps/mobile/src/components/SignUpForm.tsx',
    'apps/mobile/src/lib/billing.ts',
  ])
    assert.equal(run([p]).tier, 'needs-human', p)
})
test('keywords match whole words only', () => {
  assert.equal(ruleFor('apps/mobile/src/lib/author-bio.ts'), null)
  assert.equal(ruleFor('docs/paywall-notes.md'), null)
})
test('onboarding step screens are safe, (auth)/sign-in.tsx is not', () => {
  assert.equal(run(['apps/mobile/src/app/(auth)/onboarding/7.tsx']).tier, 'safe')
  assert.equal(run(['apps/mobile/src/__tests__/onboarding-07.test.tsx']).tier, 'safe')
  assert.equal(run(['apps/mobile/src/app/(auth)/sign-in.tsx']).tier, 'needs-human')
})
test('rename from a safe path into a risky one is needs-human', () => {
  const r = run([{ path: 'scripts/a.mjs', previous_filename: 'docs/a.md' }])
  assert.equal(r.tier, 'needs-human')
  assert.deepEqual(r.reasons, [{ path: 'scripts/a.mjs', rule: 'scripts/**' }])
})
test('rename from a risky path to a safe one is needs-human', () => {
  const r = run([{ path: 'docs/x.sql', previous_filename: 'supabase/x.sql' }])
  assert.equal(r.tier, 'needs-human')
  assert.deepEqual(r.reasons, [{ path: 'supabase/x.sql', rule: 'supabase/**' }])
})
test('mixed PR is needs-human and lists only the risky file', () => {
  const r = run(['docs/a.md', 'apps/mobile/src/lib/streak.ts', 'supabase/m.sql'])
  assert.equal(r.tier, 'needs-human')
  assert.deepEqual(r.reasons, [{ path: 'supabase/m.sql', rule: 'supabase/**' }])
})
test('a fork PR is needs-human even with safe files', () => {
  const r = run(['docs/a.md'], { headRepo: 'evil/r' })
  assert.equal(r.tier, 'needs-human')
  assert.equal(r.reasons[0].path, '(pull request)')
  assert.equal(run(['docs/a.md'], { headRepo: null }).tier, 'needs-human') // deleted fork
})
test('a truncated or 3000-file list is needs-human', () => {
  assert.equal(run(['docs/a.md'], { fileCount: 2 }).tier, 'needs-human')
  assert.equal(run(['docs/a.md'], { fileCount: 3000 }).tier, 'needs-human')
})
test('a newline in a file name cannot hide a risky path', () => {
  assert.equal(run(['.github/workflows/x\ny.yml']).tier, 'needs-human')
  assert.equal(run(['scripts/a\nb.mjs']).tier, 'needs-human')
})
