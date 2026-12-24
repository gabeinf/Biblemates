import { beforeAll, beforeEach, describe, expect, it } from '@jest/globals'
import { Farm, fresh, PA, type Clip, type Fx, type Tile } from '@biblemates/pasture'
import clips from '@biblemates/pasture/clips'
import { loadSkia } from '../../../../../jest.skia'
import { Z, stageOf } from '../../stage'
import { mark } from '../../store'
import { bitsFor } from './bits'
import { planOf } from './plan'
import { layersOf } from './rows'
import { mul, pieces } from './sprites'

const none = new Set<string>()
const farmWith = (t: Record<string, Tile>, more = {}) =>
  new Farm(0, { ...fresh(0), barn: 1, g: 99, t, ...more })
const wheat = (g = 9): Tile => ({ s: 1, w: 0, p: { id: 'wheat', g, picks: 0 } })
const one = (t: Tile, more = {}, falling = none) =>
  [...planOf(farmWith({ '70,8': t }, more), falling).rows.values()][0][0]

beforeAll(loadSkia)

describe('the plan of the field', () => {
  it('joins soil with its neighbors, and knows what is watered', () => {
    const { soil } = planOf(
      farmWith({ '70,8': { s: 1 }, '71,8': { s: 1, w: 1 }, '70,9': { s: 1 } }),
      none,
    )
    expect(soil.map((s) => [s.at, s.join, s.wet])).toEqual([
      ['70,8', 2 + 4, false],
      ['71,8', 8, true],
      ['70,9', 1, false],
    ])
  })

  it('joins fences with fences and gates, and lays paths under everything', () => {
    const plan = planOf(
      farmWith({
        '70,8': { o: 'fence' },
        '71,8': { o: 'gate' },
        '70,9': { o: 'fence' },
        '72,8': { o: 'path' },
      }),
      none,
    )
    expect(plan.rows.get(8)!.map((i) => i.art)).toEqual(['fence/6', 'gate/0'])
    expect(plan.flat.map((i) => i.at)).toEqual(['72,8'])
  })

  it('shows seeds until the water has landed, and mixed seeds by their own colors', () => {
    const sown: Tile = { s: 1, w: 1, p: { id: 'wheat', g: 0, picks: 0, mx: 1 } }
    expect(one(sown).art).toBe('plant/wheat/1')
    expect(one(sown, {}, new Set(['70,8'])).art).toBe('plant/mixed/0')
  })

  it('dries the weeds of a ruined farm', () => {
    expect(one({ d: 'weed' }).dry).toBe(false)
    expect(one({ d: 'weed' }, { barn: 0 }).dry).toBe(true)
  })
})

describe('the pictures of the field', () => {
  const rowOf = (n: number, rest = false) => {
    const t: Record<string, Tile> = {}
    for (let i = 0; i < n; i++) t[`${40 + (i % 30)},${8 + Math.floor(i / 30)}`] = wheat()
    return layersOf(farmWith(t), 1, rest)
  }

  it('sways every plant up to 30, then only every third ripe one as a whole', () => {
    const few = rowOf(30).find((l) => l.z === Z.row(8))!
    expect(few.live).toHaveLength(30)
    expect(few.live[0].parts.length).toBeGreaterThan(3)
    const many = rowOf(31).find((l) => l.z === Z.row(8))!
    const swaying = many.live.filter((l) => l.clip!.an!.some((a) => a.d === 3000))
    expect(swaying).toHaveLength(10)
  })

  it('stands still for who asked for less motion', () => {
    expect(rowOf(5, true).flatMap((l) => l.live)).toHaveLength(0)
  })

  it('redraws only the row that changed', () => {
    const t = { '70,8': wheat(), '70,9': wheat() }
    const before = layersOf(farmWith(t), 1, false),
      after = layersOf(farmWith({ ...t, '71,9': { d: 'stone', hp: 2 } }), 1, false)
    const at = (all: typeof before, r: number) => all.find((l) => l.z === Z.row(r))
    expect(at(after, 8)).toBe(at(before, 8))
    expect(at(after, 9)).not.toBe(at(before, 9))
  })

  it('cuts every plant so that each moving node carries its share, and at rest nothing shifts', () => {
    const all = clips as unknown as Record<string, Clip>
    for (const k of Object.keys(all).filter((c) => c.startsWith('plant/'))) {
      const [, id, s] = k.split('/')
      expect(all[k].hide ?? all[k].op ?? all[k].tf).toBeUndefined() // `cut` reads only what moves
      const parts = pieces(k, () => PA.plantSvg(id, +s, 31), k, 0.25),
        moving = new Set(parts.flatMap((p) => p.steps.map((q) => q.n)))
      for (const p of parts.filter((q) => q.post)) {
        let m = [1, 0, 0, 1, 0, 0]
        for (const q of p.steps)
          m = mul(mul(m, q.pre ?? [1, 0, 0, 1, 0, 0]), q.m ?? [1, 0, 0, 1, 0, 0])
        mul(m, p.post!).forEach((v, i) => expect(v).toBeCloseTo(i % 3 ? 0 : 1, 4))
      }
      for (const a of all[k].an ?? []) expect([k, a.n, moving.has(a.n)]).toEqual([k, a.n, true])
    }
  })
})

describe('what flies when an action lands', () => {
  const stage = stageOf({ width: 299, height: 640 }, { top: 0, bottom: 0 })
  const at = { c: 70, r: 8 }
  const bits = (fx: Fx[], rest = false, filled = 0) => bitsFor(fx, stage, 1, null, rest, filled)
  const end = (b: ReturnType<typeof bits>[number]) => {
    const [, x, y] = b.clip!.an![0].k.at(-1)!
    return [b.x + x, b.y + y]
  }
  beforeEach(() => mark('tool', { x: 200, y: 300, w: 60, h: 60 }))

  it('sends a crop to the tool button, wherever the Hud put it', () => {
    const [b] = bits([{ t: 'pick', ...at, k: 'wheat', n: 1 }])
    expect(end(b).map(Math.round)).toEqual([230, 330])
  })

  it('throws as much dust as the rules say, and four drops for water', () => {
    expect(bits([{ t: 'puff', ...at, color: '#8A6238', n: 9 }])).toHaveLength(9)
    expect(bits([{ t: 'water', ...at }])).toHaveLength(4)
  })

  it('fills the can with a drop per serving, six at most', () => {
    expect(bits([{ t: 'well' }], false, 3)).toHaveLength(3)
    expect(bits([{ t: 'well' }], false, 8)).toHaveLength(6)
  })

  it('flies nothing for who asked for less motion', () => {
    const fx: Fx[] = [
      { t: 'puff', ...at, color: '#8A6238', n: 9 },
      { t: 'gain', ...at, k: 'wood', n: 10 },
      { t: 'water', ...at },
      { t: 'pick', ...at, k: 'wheat', n: 1 },
    ]
    expect(bits(fx, true)).toHaveLength(0)
  })
})
