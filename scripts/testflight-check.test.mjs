import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as tf from './testflight-check.mjs'

const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const good = `Environment: production
EXPO_PUBLIC_SUPABASE_URL=https://abc.supabase.co
EXPO_PUBLIC_SERVER_URL=https://api.example.com
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=*****
EXPO_PUBLIC_REVENUECAT_API_KEY=appl_abc
EXPO_PUBLIC_PRIVACY_URL=https://example.com/privacy
EXPO_PUBLIC_SENTRY_DSN=https://k@x.io/1`

test('the production variables: complete, also with one hidden', () =>
  assert.deepEqual(
    tf.envChecks(tf.readEnv(good)).map((c) => c.ok),
    [true, true],
  ))
test('a wrong or missing one is named, its value never shown', () => {
  const [c, crash] = tf.envChecks(
    tf.readEnv(
      'EXPO_PUBLIC_SERVER_URL=http://192.168.9.9:3000\nEXPO_PUBLIC_REVENUECAT_API_KEY=test_secret',
    ),
  )
  assert.equal(c.ok, false)
  assert.equal(crash.ok, false)
  assert.match(c.next, /SERVER_URL.*REVENUECAT_API_KEY/)
  assert.doesNotMatch(c.next, /192\.168|test_secret/)
})
test('migrations that the database does not have', () => {
  const files = ['20260101000000_a.sql', '20260102000000_b.sql']
  assert.equal(tf.migrationCheck(files, ['20260101000000', '20260102000000']).ok, true)
  assert.match(
    tf.migrationCheck(files, [20260101000000]).next,
    /1 not applied, the first is 20260102000000/,
  )
})
test('a function: missing, older than its code, refusing its callers, or fine', () => {
  const at = Date.parse('2026-12-20T00:00:00Z')
  const list = [
    { slug: 'push', updated_at: at, verify_jwt: false },
    { name: 'revenuecat', updated_at: '2026-12-20T00:00:00Z', verify_jwt: true },
  ]
  assert.equal(tf.functionCheck('push', list, at - 1).ok, true)
  assert.match(tf.functionCheck('push', list, at + 1).next, /older/)
  assert.match(tf.functionCheck('revenuecat', list, 0).next, /refuses/)
  assert.match(tf.functionCheck('daily-reminder', list, 0).next, /not deployed/)
})
test('secrets by name', () => {
  assert.equal(tf.secretCheck('A', [{ name: 'A', value: 'x' }]).ok, true)
  assert.equal(tf.secretCheck('B', [{ name: 'A', value: 'x' }]).ok, false)
})
test('the ids in this repo agree, and a changed one is noticed', () => {
  const now = {
    config: file('superwall/paywalls/pro/config.ts'),
    lock: file('superwall/superwall.lock'),
    gate: file('apps/mobile/src/components/ProGate.tsx'),
    guide: file('docs/release.md'),
  }
  assert.deepEqual(tf.idCheck(now).ok, true, tf.idCheck(now).next)
  assert.match(
    tf.idCheck({ ...now, config: now.config.replace('pro.monthly', 'pro.weekly') }).next,
    /pro\.weekly/,
  )
  assert.equal(tf.idCheck({ ...now, gate: '' }).ok, false)
})
test('no answer is not "missing": nobody is told to set a secret again', () => {
  for (const c of [tf.secretCheck('A', null), tf.functionCheck('push', null, 0)]) {
    assert.equal(c.ok, false)
    assert.match(c.next, /did not answer/)
  }
})
test('content: gaps are counted, with the first', () => {
  const full = { install_url: true, help_email: true, gaps: [], season: true, study: true }
  assert.ok(tf.contentChecks(full).every((c) => c.ok))
  const bad = tf
    .contentChecks({ ...full, install_url: false, gaps: ['2027-01-18', '2027-01-19'] })
    .filter((c) => !c.ok)
  assert.equal(bad.length, 2)
  assert.match(bad[1].next, /2 of them, from 2027-01-18/)
})
test('rows, whatever the tool prints around them', () => {
  assert.deepEqual(tf.readRows('Connecting...\n[{"a": 1}]\n'), [{ a: 1 }])
  assert.deepEqual(tf.readRows('{"rows": [{"a": 1}]}'), [{ a: 1 }])
  assert.deepEqual(tf.readRows('[]'), [])
  assert.equal(tf.readRows('no'), null)
  assert.equal(tf.readRows('{oops'), null)
})
