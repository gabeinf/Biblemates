import { describe, expect, it, jest } from '@jest/globals'
import {
  CHIBI_SHEEP_MOOD,
  RIVE_CONTRACT,
  SHEEP_MOOD,
  SHEEP_MOODS,
  setSheepMood,
} from './rive-contract'

// The app has no Node types; Jest runs from apps/mobile.
const { readFileSync } = jest.requireActual('node:fs') as {
  readFileSync: (path: string) => { toString: (encoding: string) => string }
}
const sheepRiv = readFileSync('assets/rive/biblemates-sheep.riv').toString('latin1')

describe('rive contract', () => {
  it('maps the 14 sheep moods to mood values 0-13 in order', () => {
    expect(SHEEP_MOODS).toHaveLength(14)
    expect(Object.values(SHEEP_MOOD)).toEqual(Array.from({ length: 14 }, (_, i) => i))
    expect(SHEEP_MOOD.idle).toBe(0)
    expect(SHEEP_MOOD.encouraging).toBe(13)
  })

  it('declares the sheep mood number and hop trigger', () => {
    expect(RIVE_CONTRACT.lamb.numbers).toEqual(['mood'])
    expect(RIVE_CONTRACT.lamb.triggers).toEqual(['hop'])
  })

  it('has every sheep input and artboard name inside the shipped .riv', () => {
    const { artboard, stateMachine, numbers, triggers } = RIVE_CONTRACT.lamb
    for (const name of [artboard, stateMachine, ...numbers, ...triggers]) {
      expect(sheepRiv.includes(name)).toBe(true)
    }
  })

  it('has unique input names per character', () => {
    for (const c of Object.values(RIVE_CONTRACT)) {
      const all = [...c.booleans, ...c.numbers, ...c.triggers]
      expect(new Set(all).size).toBe(all.length)
    }
  })

  it('maps every Chibi mood to a real sheep mood', () => {
    expect(Object.keys(CHIBI_SHEEP_MOOD)).toEqual(['idle', 'cheer', 'reading', 'think', 'waiting'])
    for (const m of Object.values(CHIBI_SHEEP_MOOD)) expect(SHEEP_MOODS).toContain(m)
  })

  it('setSheepMood sets the mood number, and is a no-op when the runtime cannot', () => {
    const set = jest.fn()
    setSheepMood({ numberProperty: () => ({ set }) }, 'celebrate')
    expect(set).toHaveBeenCalledWith(SHEEP_MOOD.celebrate)
    expect(() => setSheepMood(null, 'idle')).not.toThrow()
    expect(() => setSheepMood({ numberProperty: () => undefined }, 'idle')).not.toThrow()
    expect(() =>
      setSheepMood(
        {
          numberProperty: () => {
            throw new Error('deprecated')
          },
        },
        'idle',
      ),
    ).not.toThrow()
  })
})
