import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkReleaseEnv, releaseWarnings } from './check-release-env.mjs'

const good = {
  EAS_BUILD_PROFILE: 'production',
  EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
  EXPO_PUBLIC_SERVER_URL: 'https://api.example.com',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
  EXPO_PUBLIC_REVENUECAT_API_KEY: 'appl_abc',
  EXPO_PUBLIC_PRIVACY_URL: 'https://example.com/privacy',
}
const bad = (over) => checkReleaseEnv({ ...good, ...over })

test('passes with a complete production env', () => assert.deepEqual(checkReleaseEnv(good), []))
test('is a no-op for other profiles, even with nothing set', () => {
  assert.deepEqual(checkReleaseEnv({ EAS_BUILD_PROFILE: 'preview' }), [])
  assert.deepEqual(checkReleaseEnv({}), [])
})
test('fails on a missing variable, naming it', () => {
  const [msg, ...rest] = bad({ EXPO_PUBLIC_SERVER_URL: undefined })
  assert.match(msg, /EXPO_PUBLIC_SERVER_URL/)
  assert.equal(rest.length, 0)
})
test('rejects http:// and non-URLs', () => {
  assert.equal(bad({ EXPO_PUBLIC_SUPABASE_URL: 'http://abc.supabase.co' }).length, 1)
  assert.equal(bad({ EXPO_PUBLIC_PRIVACY_URL: 'http://example.com/p' }).length, 1)
  assert.equal(bad({ EXPO_PUBLIC_PRIVACY_URL: 'example.com/p' }).length, 1)
})
test('rejects localhost, loopback, LAN and .local hosts', () => {
  for (const host of [
    'localhost',
    '127.0.0.1',
    '10.0.0.5',
    '192.168.1.20',
    '172.16.0.1',
    '172.31.9.9',
    'mac.local',
  ]) {
    assert.equal(bad({ EXPO_PUBLIC_SERVER_URL: `https://${host}:3000` }).length, 1, host)
  }
})
test('allows public hosts that merely resemble private ranges', () => {
  assert.deepEqual(bad({ EXPO_PUBLIC_SERVER_URL: 'https://172.32.0.1' }), [])
  assert.deepEqual(bad({ EXPO_PUBLIC_SERVER_URL: 'https://10.example.com' }), [])
})
test('requires an appl_ RevenueCat key (rejects test_ and goog_)', () => {
  assert.equal(bad({ EXPO_PUBLIC_REVENUECAT_API_KEY: 'test_abc' }).length, 1)
  assert.equal(bad({ EXPO_PUBLIC_REVENUECAT_API_KEY: 'goog_abc' }).length, 1)
})
test('requires the publishable key to be non-blank', () =>
  assert.equal(bad({ EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '  ' }).length, 1))
test('only warns about a missing crash reporting key', () => {
  assert.equal(releaseWarnings(good).length, 1)
  assert.deepEqual(checkReleaseEnv(good), [])
  assert.deepEqual(releaseWarnings({ ...good, EXPO_PUBLIC_SENTRY_DSN: 'https://k@x.io/1' }), [])
  assert.deepEqual(releaseWarnings({ EAS_BUILD_PROFILE: 'preview' }), [])
})
test('never echoes values', () => {
  const out = bad({
    EXPO_PUBLIC_SERVER_URL: 'http://192.168.9.9:3000',
    EXPO_PUBLIC_REVENUECAT_API_KEY: 'test_secret',
  }).join()
  assert.doesNotMatch(out, /192\.168|test_secret/)
})
