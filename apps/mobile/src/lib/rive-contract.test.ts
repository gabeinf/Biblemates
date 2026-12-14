import { describe, expect, it } from '@jest/globals'
import { MOOD_IDS } from '@biblemates/shared'
import { LAMB_MOOD_INPUT, RIVE_CONTRACT } from './rive-contract'

describe('rive contract', () => {
  it('maps every MoodId to a declared lamb trigger', () => {
    for (const id of MOOD_IDS) {
      expect(RIVE_CONTRACT.lamb.triggers as readonly string[]).toContain(LAMB_MOOD_INPUT[id])
    }
  })

  it('declares no mood trigger without a MoodId', () => {
    const mapped = Object.values(LAMB_MOOD_INPUT)
    for (const t of RIVE_CONTRACT.lamb.triggers) {
      if (t.startsWith('mood_')) expect(mapped).toContain(t)
    }
  })

  it('has unique input names per character', () => {
    for (const c of Object.values(RIVE_CONTRACT)) {
      const all = [...c.booleans, ...c.triggers]
      expect(new Set(all).size).toBe(all.length)
    }
  })
})
