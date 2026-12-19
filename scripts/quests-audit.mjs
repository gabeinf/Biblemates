// `node scripts/quests-audit.mjs before|after`: exports the web build, then runs e2e/quests-audit.spec.ts, which
// measures the Quests screen against docs/quests-reference at 393 and 360 wide. Output: artifacts/quests-audit/<phase>/.
// Not part of `pnpm verify`.
import { spawnSync } from 'node:child_process'
import { repoRoot } from './lib/tree-hash.mjs'

const phase = process.argv[2] ?? 'after'
const root = repoRoot()
const env = {
  ...process.env,
  EXPO_NO_DOTENV: '1',
  EXPO_NO_TELEMETRY: '1',
  EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'placeholder-publishable-key',
  EXPO_PUBLIC_SERVER_URL: 'http://127.0.0.1:3999',
  QUESTS_AUDIT: phase,
}
const run = (cmd, args) => {
  const { status } = spawnSync(cmd, args, { cwd: root, env, stdio: 'inherit' })
  if (status !== 0) process.exit(status ?? 1)
}
run('pnpm', ['--dir', 'apps/mobile', 'exec', 'expo', 'export', '-p', 'web', '--output-dir', '../../artifacts/web'])
run('pnpm', ['exec', 'playwright', 'test', 'e2e/quests-audit.spec.ts'])
