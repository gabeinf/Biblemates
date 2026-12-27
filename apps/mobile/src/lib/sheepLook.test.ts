import { describe, expect, it, jest } from '@jest/globals'
import {
  DEFAULT_LOOK,
  ONBOARDING_SKINS,
  SKINS,
  WOOLS,
  applySheepLook,
  lookColors,
  parseLook,
  randomLook,
  setLashes,
  shadedColors,
  woolTones,
} from './sheepLook'
import { TINT_HEXES } from './sheep-tint'

describe('shadedColors', () => {
  it('takes the same share of light from every colour, the eyes too, and keeps them opaque', () => {
    const c = shadedColors(DEFAULT_LOOK, 0.16)
    expect(c.tint_ffffff! >>> 0).toBe(0xffd6d6d6)
    expect(c.tint_dda986! >>> 0).toBe(0xffba8e71)
    expect(Object.keys(c)).toHaveLength(TINT_HEXES.length)
  })
  it('without shade is the look itself', () => {
    expect(shadedColors(DEFAULT_LOOK, 0)).toMatchObject(lookColors(DEFAULT_LOOK))
  })
})

describe('parseLook', () => {
  it('returns the default for junk', () => {
    for (const raw of [null, undefined, 5, 'x', [], {}])
      expect(parseLook(raw)).toEqual(DEFAULT_LOOK)
  })

  it('falls back per field for unknown ids and trims the name', () => {
    const look = parseLook({
      name: '  A very long sheep name indeed  ',
      wool: 'mocha',
      skin: 'purple',
      hat: 'crown',
      glasses: 'monocle',
      neck: 7,
      lashes: 'yes',
    })
    expect(look).toMatchObject({
      wool: 'mocha',
      skin: 'tan',
      hat: 'crown',
      glasses: 'none',
      neck: 'none',
      lashes: false,
    })
    expect(look.name).toBe('A very long sh')
  })

  it('ignores the backdrop an old look was saved with', () => {
    expect(parseLook({ ...DEFAULT_LOOK, ring: 'iris' })).toEqual(DEFAULT_LOOK)
  })

  it('keeps a valid look as is', () => {
    const look = {
      ...DEFAULT_LOOK,
      wool: 'choc',
      skin: 'cocoa',
      hat: 'party',
      lashes: true,
    } as const
    expect(parseLook(look)).toEqual(look)
  })
})

describe('gender toggle', () => {
  it('girl turns blush on (pink if none), boy drops lashes and blush', () => {
    const girl = setLashes({ ...DEFAULT_LOOK, blush: 'none' }, true)
    expect(girl).toMatchObject({ lashes: true, blush: 'pink' })
    expect(setLashes({ ...DEFAULT_LOOK, blush: 'coral' }, true).blush).toBe('coral')
    expect(setLashes(girl, false)).toMatchObject({ lashes: false, blush: 'none' })
  })
})

describe('onboarding', () => {
  it('offers four skins, no stone or snow, all valid', () => {
    expect(ONBOARDING_SKINS).toEqual(['tan', 'caramel', 'cocoa', 'rose'])
    for (const s of ONBOARDING_SKINS) expect(SKINS.some((k) => k.id === s)).toBe(true)
  })
})

describe('randomLook', () => {
  it('is always a valid look and keeps the gender', () => {
    for (let i = 0; i < 50; i++) {
      const l = randomLook({ ...DEFAULT_LOOK, lashes: i % 2 === 0 })
      expect(parseLook(l)).toEqual(l)
      expect(l.lashes).toBe(i % 2 === 0)
      if (!l.lashes) expect(l.blush).toBe('none')
    }
  })
})

describe('lookColors', () => {
  it('the default look is the file’s own colours', () => {
    const c = lookColors(DEFAULT_LOOK)
    expect(c.tint_fefaf5).toBe(0xfffefaf5 | 0)
    expect(c.tint_dda986).toBe(0xffdda986 | 0)
    expect(c.tint_f4907c).toBe(0xfff4907c | 0)
  })

  it('has light mocha and chocolate wool, with swirls lighter on dark wool and darker on light wool', () => {
    expect(WOOLS.map((w) => w.id)).toEqual(expect.arrayContaining(['mocha', 'choc']))
    const lum = (h: string) => [1, 3, 5].reduce((s, i) => s + parseInt(h.slice(i, i + 2), 16), 0)
    const cmp = (id: string) => {
      const hex = WOOLS.find((w) => w.id === id)!.hex
      return lum(`#${woolTones(hex).swirl}`) - lum(hex)
    }
    expect(cmp('choc')).toBeGreaterThan(0)
    expect(cmp('char')).toBeGreaterThan(0)
    expect(cmp('sky')).toBeLessThan(0)
    expect(cmp('mocha')).toBeLessThan(0)
  })

  it('recolours skin tones by ratio so shading survives, and hides blush as face colour', () => {
    const c = lookColors({ ...DEFAULT_LOOK, skin: 'cocoa', blush: 'none' })
    expect(c.tint_dda986).toBe(0xff8e5b3c | 0)
    expect(c.tint_f4907c).toBe(c.tint_dda986)
    expect(c.tint_a0613f).not.toBe(0xffa0613f | 0)
  })
})

describe('applySheepLook', () => {
  it('writes colours, enums and lashes, and tolerates a missing instance', () => {
    const set = jest.fn()
    const inst = {
      colorProperty: jest.fn(() => ({ set })),
      enumProperty: jest.fn(() => ({ set })),
      booleanProperty: jest.fn(() => ({ set })),
    }
    applySheepLook(inst, { ...DEFAULT_LOOK, hat: 'crown', lashes: true })
    expect(set).toHaveBeenCalledWith('crown')
    expect(set).toHaveBeenCalledWith(true)
    expect(() => applySheepLook(null, DEFAULT_LOOK)).not.toThrow()
  })
})
