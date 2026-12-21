import { describe, expect, it } from '@jest/globals'
import { gateFor } from '../hooks/use-entitlement'

describe('the trial gate', () => {
  it('no entitlement sends the player to the trial (step 14)', () => {
    expect(gateFor('none')).toBe('trial')
  })

  it('an active entitlement (trial or paid) lets them in', () => {
    expect(gateFor('active')).toBe('allow')
  })

  it('fails open when it cannot work: no key, or the store failed', () => {
    expect(gateFor('open')).toBe('allow')
  })

  it('waits while the store has not answered yet', () => {
    expect(gateFor(null)).toBe('checking')
  })
})
