import { describe, expect, it, jest } from '@jest/globals'
import {
  SHEEP_TINTS,
  TINT_HEXES,
  argbInt,
  setSheepTint,
  tintFilter,
  tintHex,
} from './sheep-tint'

describe('sheep tint', () => {
  it('leaves a color alone with no tint', () => {
    expect(tintHex('fae2bd', [])).toBe('fae2bd')
  })

  it('brightness scales the channels (the sleeper is darker)', () => {
    expect(tintHex('ffffff', [{ brightness: 0.5 }])).toBe('808080')
    const [r] = [tintHex('fefaf5', SHEEP_TINTS.sleeper).slice(0, 2)]
    expect(parseInt(r, 16)).toBeLessThan(0xb0)
  })

  it('sepia warms white toward tan and grayscale removes the hue', () => {
    expect(tintHex('ffffff', [{ sepia: 1 }])).toBe('ffffef') // CSS sepia(1) of white, clamped
    const g = tintHex('d49a74', [{ grayscale: 1 }])
    expect(g.slice(0, 2)).toBe(g.slice(2, 4))
    expect(g.slice(2, 4)).toBe(g.slice(4, 6))
  })

  it('every scene tint produces a valid hex for every base color', () => {
    for (const t of [SHEEP_TINTS.friend, SHEEP_TINTS.sleeper])
      for (const h of TINT_HEXES) expect(tintHex(h, t)).toMatch(/^[0-9a-f]{6}$/)
  })

  it('argbInt is opaque signed ARGB', () => {
    expect(argbInt('000000')).toBe(0xff000000 | 0)
    expect(argbInt('ffffff')).toBe(-1)
  })

  it('writes one color property per base color and tolerates missing ones', () => {
    const set = jest.fn()
    const n = setSheepTint({ colorProperty: () => ({ set }) }, SHEEP_TINTS.friend)
    expect(n).toBe(TINT_HEXES.length)
    expect(set).toHaveBeenCalledTimes(TINT_HEXES.length)
    expect(setSheepTint({ colorProperty: () => undefined }, SHEEP_TINTS.friend)).toBe(0)
    expect(setSheepTint(null, SHEEP_TINTS.friend)).toBe(0)
    expect(
      setSheepTint(
        {
          colorProperty: () => {
            throw new Error('x')
          },
        },
        SHEEP_TINTS.friend,
      ),
    ).toBe(0)
  })

  it('exposes the same tint as an RN filter (hue-rotate in degrees)', () => {
    expect(tintFilter([])).toBeUndefined()
    expect(tintFilter([{ sepia: 0.3 }, { hueRotate: -14 }, { saturate: 1.5 }])).toEqual([
      { sepia: 0.3 },
      { hueRotate: '-14deg' },
      { saturate: 1.5 },
    ])
  })
})
