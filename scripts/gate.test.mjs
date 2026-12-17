import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commentBody, decide } from './gate.mjs'

const d = (over) => decide({ tier: 'safe', labelled: false, byBot: false, draft: false, ...over })

test('safe PR arms', () => {
  assert.deepEqual(d(), { addNeedsHuman: false, removeNeedsHuman: false, arm: true, disarm: false })
})
test('risky PR gets the label and loses auto-merge, even if it was armed before', () => {
  const a = d({ tier: 'needs-human' })
  assert.deepEqual([a.addNeedsHuman, a.arm, a.disarm], [true, false, true])
  assert.equal(d({ tier: 'needs-human', labelled: true, byBot: true }).addNeedsHuman, false)
})
test('bot-applied label comes off once the PR is safe again, then it arms', () => {
  const a = d({ labelled: true, byBot: true })
  assert.deepEqual([a.removeNeedsHuman, a.arm], [true, true])
})
test('a human-applied label is a hold: kept, never armed', () => {
  const a = d({ labelled: true, byBot: false })
  assert.deepEqual([a.removeNeedsHuman, a.arm, a.disarm], [false, false, true])
})
test('drafts are never armed and are disarmed', () => {
  const a = d({ draft: true })
  assert.deepEqual([a.arm, a.disarm], [false, true])
})
test('comment lists the risky paths with their rules', () => {
  const c = commentBody({
    tier: 'needs-human',
    reasons: [{ path: 'scripts/a.mjs', rule: 'scripts/**' }],
  })
  assert.match(c, /`scripts\/a\.mjs` \(scripts\/\*\*\)/)
  assert.match(commentBody({ tier: 'safe', reasons: [] }), /safe tier/)
})
