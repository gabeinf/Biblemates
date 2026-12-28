import { beforeAll, describe, expect, it, jest } from '@jest/globals'
import { fresh, parseArt, TW, type State } from '@biblemates/pasture'
import { loadSkia } from '../../../../../jest.skia'
import { drawing } from '../../art'
import { farm, flush, openFarm, setUi, ui } from '../../store'
import { HILL_FAR, HILL_NEAR } from '../../../../theme/pasture/ground'
import { flat, HOME13, landBase, landSvg } from './land'
import { moonAt, skyAt, sunAt } from './sky'
import { tapGround } from './taps'
import { hello } from './hello'
import { glows, spots, things, townOf, under } from './town'

beforeAll(loadSkia)

const NOON = Date.UTC(2026, 11, 23)
/** A farm past the guide at hour `h`. */
function open(h: number, set: Partial<State> = {}) {
  const now = NOON + h * 3600e3
  openFarm({
    state: {
      ...fresh(Math.floor((now / 1000 - 6 * 3600) / 86400)),
      intro: 1,
      barn: 1,
      wellok: 1,
      g: 99,
      ch: 2,
      ...set,
    },
    clock: { now, offset: 0, goals: 0, at: Date.now() },
  })
}
const town = () => townOf(farm())

describe('the sky', () => {
  it('has the hour of the design and divides the sky by the tint', () => {
    expect(skyAt(12)).toEqual({
      skyTop: 'rgb(120,194,236)',
      skyLow: 'rgb(221,241,242)',
      top: 'rgb(120,194,236)',
      low: 'rgb(221,241,242)',
      tint: 'rgb(255,255,255)',
      star: 0,
      glow: 0,
    })
    expect(skyAt(23).star).toBe(1)
    expect(skyAt(-1)).toEqual(skyAt(23))
    expect([sunAt(12).up, moonAt(12).up, sunAt(23).up, moonAt(23).up]).toEqual([
      true,
      false,
      false,
      true,
    ])
  })
})

describe('the land', () => {
  const farmland = { ch: 2, barn: 1, wellok: 1, season: 0 }
  it('changes with the season, the chapter and the house', () => {
    expect(landBase(landSvg(farmland))).toBe('#86AC4C')
    expect(landBase(landSvg({ ...farmland, season: 3 }))).toBe('#CFDDE7')
    expect(landBase(landSvg({ ...farmland, barn: 0 }))).toBe('#8E8159')
    expect(landSvg({ ...farmland, season: 3 })).not.toContain('r="1.300"')
    expect(landSvg({ ...farmland, ch: 5 })).toContain('scale(.62)')
  })
  it('needs no layer for a see-through shape', () => {
    const layers = (svg: string) => parseArt(svg).nodes.filter((n) => n.op && n.op < 1).length
    expect(layers(landSvg(farmland))).toBeGreaterThan(0)
    expect(layers(flat(landSvg(farmland)))).toBe(0)
  })
  it('is drawn by the art kit, hills too', () => {
    for (const svg of [landSvg(farmland), HILL_FAR, HILL_NEAR])
      expect(drawing(svg).ops.length).toBeGreaterThan(1)
    expect(parseArt(landSvg(farmland)).grads.pgd.stops).toHaveLength(3)
  })
})

describe('what stands on it', () => {
  it('draws every building, and hangs boards and drops smoke at night', () => {
    open(11, {
      bl: [{ k: 'coop', c: 60, r: 5, d: 3, done: 1 }],
      seen: { barn: 1 },
    })
    const day = things(town(), false, false),
      night = things(town(), true, false)
    for (const t of [...day, ...night]) expect(drawing(t.svg).ops.length).toBeGreaterThan(0)
    expect(day.map((t) => t.id)).toContain('bl0')
    expect(day.find((t) => t.id === 'barn-sign')!.swing).toBeUndefined()
    expect(day.find((t) => t.id === 'smith-sign')!.swing).toBeDefined()
    expect(night.filter((t) => t.id.endsWith('-closed'))).toHaveLength(5)
    expect(night.find((t) => t.id === 'smith')!.closed).toBe(true)
  })
  it('lifts the lid of the open box', () => {
    open(11)
    const box = (lid: boolean) => things(town(), false, lid).find((t) => t.id === 'box')!.svg
    expect(box(true)).toContain('rotate(-13 30 9)')
    expect(box(false)).not.toContain('rotate(-13 30 9)')
  })
  it('puts the other lamps out late', () => {
    open(11)
    expect(glows(town(), true).length).toBeLessThan(glows(town(), false).length)
  })
})

describe('a star lantern', () => {
  it('glows at night as the lantern does; the manger does not', () => {
    const lit = (o: string) => {
      open(23, { t: { '68,5': { o } } })
      return glows(town(), true)
    }
    expect(lit('starlantern')).toEqual(lit('lantern'))
    expect(lit('manger').length).toBe(lit('lantern').length - 1)
  })
})

describe('taps', () => {
  const at = { smith: [150, 220], home: [2030, 220], box: [2080, 230], gate: [512, 240] } as const
  const tap = (k: keyof typeof at) => tapGround(at[k][0], at[k][1])
  it('opens a shop by day and remembers the visit', () => {
    open(11)
    expect(under(spots(town()), ...at.smith)!.target).toBe('smith')
    expect(tap('smith')).toBe(true)
    expect(ui().sheet).toEqual({ k: 'shop', shop: 'smith' })
    expect(farm().st.seen.smith).toBe(1)
  })
  it('keeps shops shut at night', () => {
    open(23)
    tap('smith')
    expect(ui().sheet).toBeNull()
    expect(ui().line!.text).toBe('Closed for the night. Tubal opens at 6 AM.')
  })
  it('opens the box, the house and the road', () => {
    open(11)
    tap('box')
    expect(ui().sheet).toEqual({ k: 'box' })
    open(11)
    tap('home')
    expect(ui().room).toBe('house')
    open(11)
    tap('gate')
    expect(ui().ride).toEqual({ to: 'town' })
    expect(tapGround(900, 500)).toBe(false)
  })
})

describe('places', () => {
  it('shrinks a shop with its sign and closed board, about the shop', () => {
    open(23)
    const parts = things(town(), true, false).filter((t) => t.part?.of === 'smith')
    expect(parts.map((t) => t.id)).toEqual(['smith-sign', 'smith-closed'])
    const front = things(town(), true, false).find((t) => t.id === 'smith')!
    for (const p of parts) expect(p.part).toEqual({ of: 'smith', x: front.x + 46, y: front.y + 48 })
  })

  it('names them as the design does', () => {
    open(11, { bl: [{ k: 'coop', c: 60, r: 5, d: 1, done: 0 }] })
    expect(spots(town()).map((s) => s.label)).toEqual(
      expect.arrayContaining([
        'Barnaby’s seed shop',
        'Your house',
        'Market box',
        'Well',
        'Coop being built',
        'Go home',
        'Go to town',
      ]),
    )
  })
  it('picks the building drawn in front, whatever the order in the save', () => {
    const back = { k: 'coop', c: 60, r: 4, d: 3, done: 1 },
      front = { k: 'coop', c: 60, r: 6, d: 3, done: 1 }
    for (const bl of [
      [back, front],
      [front, back],
    ]) {
      open(11, { bl })
      expect(under(spots(town()), 61 * 28, 330)!.target).toEqual({ building: bl.indexOf(front) })
    }
  })
  it('does nothing while the farm is being built on', () => {
    open(11)
    setUi({ build: { mode: 'place', k: 'fence', cat: 0 } })
    expect(tapGround(150, 220)).toBe(false)
    expect(ui().sheet).toBeNull()
  })
})

describe('Tabitha’s clothes shop', () => {
  const withShop = (h: number, set?: Partial<State>) => {
    open(h, { place: 'town', ch: 5, ...set })
    farm().clothes = { have: ['wool:cream'], free: true }
  }
  const at = [380, 440] as const

  it('stands only where the server sells clothes', () => {
    open(11)
    expect(things(town(), false, false).some((t) => t.id.startsWith('tailor'))).toBe(false)
    expect(under(spots(town()), ...at)).toBeUndefined()
    expect(tapGround(...at)).toBe(false)
    withShop(11)
    expect(things(town(), false, false).map((t) => t.id)).toEqual(
      expect.arrayContaining(['tailor', 'tailor-sign']),
    )
    expect(tapGround(...at)).toBe(true)
    expect(ui().sheet).toEqual({ k: 'shop', shop: 'tailor' })
    expect(farm().st.seen.tailor).toBe(1)
  })

  it('covers no door and no home, and is on the screen of every phone', () => {
    withShop(11)
    const all = spots(town()),
      me = all.find((s) => s.id === 'tailor')!
    const apart = (o: { x: number; y: number; w: number; h: number }) =>
      o.x + o.w <= me.x || me.x + me.w <= o.x || o.y + o.h <= me.y || me.y + me.h <= o.y
    expect(all.filter((s) => s !== me && !apart(s))).toEqual([])
    // the homes of town, 80 x 84 at .8 of their size, from their ground point
    for (const [x, y] of [[2.2 * TW, 458], [249, 572], HOME13])
      expect(apart({ x: x - 32, y: y - 67, w: 64, h: 67 })).toBe(true)
    expect(me.x + me.w).toBeLessThanOrEqual(184 + 299)
    expect(me.y + me.h).toBeLessThan(500) // above the tab bar
  })

  it('is shut at night, with its lights out', () => {
    withShop(23)
    expect(things(town(), true, false).map((t) => t.id)).toContain('tailor-closed')
    expect(tapGround(...at)).toBe(true)
    expect(ui().sheet).toBeNull()
    expect(ui().line!.text).toBe('Closed for the night. Tabitha opens at 6 AM.')
    const lit = (asleep: boolean) =>
      glows(town(), asleep).some(
        ([x, y]) => x > me().x && x < me().x + 92 && y > me().y && y < me().y + 96,
      )
    const me = () => spots(town()).find((s) => s.id === 'tailor')!
    expect([lit(false), lit(true)]).toEqual([true, false])
  })
})

describe('the hello line', () => {
  it('is said once, also after the farm is opened again', () => {
    jest.useFakeTimers({ now: NOON + 23 * 3600e3 })
    open(23)
    hello('late')
    jest.advanceTimersByTime(700)
    expect(ui().line!.text).toContain('Nearly everyone is asleep')
    flush()
    const saved = JSON.parse(JSON.stringify(farm().st)) as State & { hi9?: string }
    expect(saved.hi9).toBe(`${saved.day}late`)
    open(23, saved)
    expect(hello('late')).toBeUndefined()
    jest.useRealTimers()
  })
})
