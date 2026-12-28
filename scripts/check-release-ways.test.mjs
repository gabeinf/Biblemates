import test from 'node:test'
import assert from 'node:assert/strict'
import { sitemapOff, strayCode, strayRoutes, strayWords } from './check-release-ways.mjs'

const F = 'apps/mobile/src/components/pasture/PastureGame.tsx'

test('a route outside the list is found, a screen and a layout are not', () => {
  assert.deepEqual(
    strayRoutes(['(main)/(tabs)/pasture.tsx', '(auth)/index.tsx', '_layout.tsx']),
    [],
  )
  assert.match(strayRoutes(['_design.tsx'])[0], /^\/_design is not a screen/)
})

test('an import from a test folder is found, however it is written', () => {
  for (const line of [
    "import { openScene } from '../../../test/pasture-scenes'",
    "const s = require('../../../test/pasture-scenes')",
    "void import('../../../test/pasture-scenes')",
    "import '../../__tests__/helpers'",
    "import { stub } from '../../../jest.reanimated'",
  ])
    assert.equal(strayCode(F, line).length, 1, line)
  assert.deepEqual(
    strayCode(F, "import { Hud } from './Hud'\nrequire('../../../assets/a.png')"),
    [],
  )
})

test('__DEV__ is found in code, not in a comment', () => {
  assert.equal(strayCode(F, 'const a = __DEV__ ? 1 : 2').length, 1)
  assert.equal(strayCode(F, "process.env.NODE_ENV !== 'production'").length, 1)
  assert.deepEqual(strayCode(F, '/** __DEV__ */ const a = 1 // __DEV__'), [])
})

test('the old words and the sitemap', () => {
  assert.equal(strayWords('x="TEST FARM"').length, 1)
  assert.deepEqual(strayWords('OFF TO TOWN'), [])
  assert.equal(sitemapOff({ expo: { plugins: ['expo-router'] } }).length, 1)
  assert.deepEqual(sitemapOff({ expo: { plugins: [['expo-router', { sitemap: false }]] } }), [])
})
