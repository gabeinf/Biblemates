// The art kit draws what the browser draws. Checked against Chromium for every drawing and clip once; these keep what broke then.
import { beforeAll, describe, expect, it } from '@jest/globals'
import { Skia } from '@shopify/react-native-skia'
import { drawArt, PA, parseArt, pose, scenery, type Clip } from '@biblemates/pasture'
import clips from '@biblemates/pasture/clips'
import { loadSkia } from '../../../jest.skia'
import { bake, drawing } from './art'

beforeAll(loadSkia)

/** The color at x, y of a drawing in its own size, on white. */
function pixel(svg: string, x: number, y: number) {
  const a = drawing(svg),
    s = Skia.Surface.Make(Math.ceil(a.w), Math.ceil(a.h))!,
    c = s.getCanvas()
  c.clear(Skia.Color('white'))
  drawArt(Skia, c, a)
  s.flush()
  return [
    ...(c.readPixels(x, y, { width: 1, height: 1, colorType: 4, alphaType: 3 }) as Uint8Array),
  ]
}
const svg = (inner: string) => `<svg width="20" height="20" viewBox="0 0 20 20">${inner}</svg>`

describe('the art kit', () => {
  it('reads #rgba: a shadow is see-through, not black', () => {
    const [r, g, b] = pixel(svg('<rect width="20" height="20" fill="#0003"/>'), 10, 10)
    expect([r, g, b]).toEqual([204, 204, 204])
  })

  it('fades a round glow smoothly from the middle to nothing at its edge', () => {
    const glow = svg(
      '<defs><radialGradient id="g"><stop offset="0" stop-color="#000F"/><stop offset="1" stop-color="#0000"/></radialGradient></defs><circle cx="10" cy="10" r="10" fill="url(#g)"/>',
    )
    const reds = [10, 12, 14, 16, 18].map((x) => pixel(glow, x, 10)[0]!)
    const steps = reds.slice(1).map((v, i) => v - reds[i]!)
    expect(reds[0]).toBeLessThan(25)
    // even steps: rings would jump and rest
    steps.forEach((v) => expect(Math.abs(v - 51)).toBeLessThan(8))
  })

  it('stands the water at the bottom of the can', () => {
    const can = PA.can(4, 8, 32)
    expect(pixel(can, 18, 24)[2]).toBeGreaterThan(200) // blue below
    expect(pixel(can, 18, 24)[0]).toBeLessThan(120)
    expect(pixel(can, 18, 14)[0]).toBeGreaterThan(220) // empty above
  })

  it('centers a big piece in its icon', () => {
    const { nodes } = parseArt(PA.decor('pool', 28))
    const inner = nodes.find((n) => n.m)!
    expect(inner.m![5]).toBeGreaterThan(5)
  })

  it('reads a sign through its span', () => {
    expect(parseArt(PA.sign('bakery', 0, 2))).toMatchObject({ w: 46, h: 39 })
  })

  it('fades a closed house as the browser does, in linear light', () => {
    const dull = pixel(
      svg('<g filter="url(#pdull)"><rect width="20" height="20" fill="#C9704A"/></g>'),
      10,
      10,
    )
    ;[155, 130, 124].forEach((v, i) => expect(Math.abs(dull[i] - v)).toBeLessThan(3)) // Chromium
  })

  it('shares one entry between coins, which number themselves', () => {
    expect(PA.coin(18)).not.toBe(PA.coin(18))
    expect(drawing(PA.coin(18))).toBe(drawing(PA.coin(18)))
  })

  it('knows that a carrot reaches below its box, and bakes all of it', () => {
    const a = drawing(PA.plantSvg('beet', 3))
    expect(a.ink.y + a.ink.height).toBeGreaterThan(a.h + 5)
    const b = bake(PA.plantSvg('beet', 3), 64)
    expect(b.height).toBeGreaterThan(72)
    expect(b.uri).toMatch(/^data:image\/png;base64,.{100}/)
  })

  it('lets sleepers breathe and hides smoke that has not risen yet', () => {
    const all = clips as unknown as Record<string, Clip>
    const rest = pose(all['walker/sheep0/zz'], 0)[10].m!,
      half = pose(all['walker/sheep0/zz'], 1700)[10].m!
    expect(rest[3]).toBeCloseTo(1)
    expect(half[3]).toBeCloseTo(0.955)
    const smoke = parseArt(PA.front('smith')).nodes.filter((n) => n.op === 0)
    expect(smoke).toHaveLength(3)
  })

  it('moves Tabitha as it moves Lydia: ears, eyes, smile and mouth, by day and by night', () => {
    const all = clips as unknown as Record<string, Clip>
    const paths = (svg: string, mode: string) => {
      const { nodes } = parseArt(svg),
        c = all[mode]!
      const d = (i: number) => nodes.find((n) => n.i === i)?.d
      // what only a clip shows: the two smiles and the open mouth
      expect(
        Object.keys(c.op ?? {}).every((i) => nodes.some((n) => n.i === +i && n.op === 0)),
      ).toBe(true)
      expect((c.an ?? []).every((t) => nodes.some((n) => n.i === t.n))).toBe(true)
      return Object.keys(c.op ?? {}).map((i) => d(+i))
    }
    for (const mode of ['idle', 'talk', 'happy'])
      for (const night of [0, 1]) {
        const key = `${mode}${night ? '/night' : ''}`
        const hers = paths(PA.keeper.tailor({ night }), `keeper/tailor/${key}`)
        expect(hers).toHaveLength(paths(PA.keeper.market({ night }), `keeper/market/${key}`).length)
        expect(hers.every(Boolean)).toBe(true)
      }
    expect(PA.keeper.tailor({ night: 1 })).not.toBe(PA.keeper.tailor({}))
  })

  it('has every node that a sheep clip moves', () => {
    const has = new Set(parseArt(scenery.qsvg(2)).nodes.map((n) => n.i))
    for (const k of ['wk', 'gz', 'zz']) {
      const c = (clips as unknown as Record<string, Clip>)[`walker/sheep2/${k}`]
      expect((c.an ?? []).every((t) => has.has(t.n))).toBe(true)
    }
  })
})
