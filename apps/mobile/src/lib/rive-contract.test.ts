import { describe, expect, it, jest } from '@jest/globals'
import {
  CHIBI_SHEEP_MOOD,
  NOT_IN_RIV,
  RIVE_CONTRACT,
  SHEEP_MOOD,
  SHEEP_MOODS,
  setSheepMood,
} from './rive-contract'
import { applySheepLook, DEFAULT_LOOK, GLASSES, HATS, NECKS } from './sheepLook'
import { TINT_HEXES } from './sheep-tint'

// The app has no Node types; Jest runs from apps/mobile.
const { readFileSync } = jest.requireActual('node:fs') as {
  readFileSync: (path: string) => { toString: (encoding: string) => string }
}
const sheepRiv = readFileSync('assets/rive/sheep.riv').toString('latin1')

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

  it.each(['lamb', 'pfp'] as const)('has every %s input and artboard name inside the shipped .riv', (c) => {
    const { artboard, stateMachine, numbers, triggers, booleans, enums } = RIVE_CONTRACT[c]
    for (const name of [artboard, stateMachine, ...numbers, ...triggers, ...booleans, ...enums]) {
      expect(sheepRiv.includes(name)).toBe(true)
    }
  })

  it('has every hat, pair of glasses and neckwear inside the shipped .riv, but the ones that wait for the next export', () => {
    // a string in the file comes after its length
    const has = (id: string) => sheepRiv.includes(String.fromCharCode(id.length) + id)
    const all = [...HATS, ...GLASSES, ...NECKS].filter((id) => id !== 'none')
    expect(all.filter((id) => !has(id))).toEqual(NOT_IN_RIV)
  })

  it('shows none in the place of one that waits, never the hat before it', () => {
    const set = jest.fn()
    const prop = (name: string) => ({ set: (v: unknown) => set(name, v) })
    const vm = { colorProperty: prop, enumProperty: prop, booleanProperty: prop }
    applySheepLook(vm, { ...DEFAULT_LOOK, hat: 'star', neck: 'wreath', glasses: 'sun' })
    const drawn = (id: string) => (NOT_IN_RIV.includes(id) ? 'none' : id)
    expect(set).toHaveBeenCalledWith('hat', drawn('star'))
    expect(set).toHaveBeenCalledWith('neck', drawn('wreath'))
    expect(set).toHaveBeenCalledWith('glasses', 'sun')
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

  it('has the ViewModel and a tint color property per base color inside the shipped .riv', () => {
    expect(sheepRiv.includes(RIVE_CONTRACT.lamb.viewModel)).toBe(true)
    for (const hex of TINT_HEXES) expect(sheepRiv.includes(`tint_${hex}`)).toBe(true)
  })

  it('setSheepMood sets the mood number and says whether it did', () => {
    const set = jest.fn()
    expect(setSheepMood({ numberProperty: () => ({ set }) }, 'celebrate')).toBe(true)
    expect(set).toHaveBeenCalledWith(SHEEP_MOOD.celebrate)
    expect(setSheepMood(null, 'idle')).toBe(false) // still loading: silent
  })

  it('setSheepMood warns (never a silent no-op) when the property is missing or the runtime throws', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(setSheepMood({ numberProperty: () => undefined }, 'idle')).toBe(false)
    expect(
      setSheepMood(
        {
          numberProperty: () => {
            throw new Error('deprecated')
          },
        },
        'idle',
      ),
    ).toBe(false)
    expect(warn).toHaveBeenCalledTimes(2)
    warn.mockRestore()
  })
})
