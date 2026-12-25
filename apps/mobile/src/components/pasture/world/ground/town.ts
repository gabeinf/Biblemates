/** What stands on the land and can change or be tapped: buildings, signs, water, lamps. Pure, from plain values. */
import { BN, BX, DAYS_TO_BUILD, GY, PA, TH, TW, WL, type Farm } from '@biblemates/pasture'
import { Z } from '../../stage'
import { CLOSED_BOARD, NOTE } from '../../../../theme/pasture/ground'
import { HOME13, LAMPS } from './land'

export const SHOPS = ['barn', 'smith', 'bakery', 'market', 'carp', 'tailor'] as const
export type Shop = (typeof SHOPS)[number]
export const KEEPERS: Record<Shop, [string, string]> = {
  barn: ['Barnaby’s seed shop', 'Barnaby'],
  smith: ['Tubal’s tool shop', 'Tubal'],
  bakery: ['Hattie’s bakery', 'Hattie'],
  market: ['Lydia’s market', 'Lydia'],
  carp: ['Noa’s workshop', 'Noa'],
  tailor: ['Tabitha’s clothes shop', 'Tabitha'],
}
/** Left and top of each shop's 92 x 96 front. */
const FRONTS: Record<Shop, [number, number]> = {
  barn: [0.2 * TW, 172],
  smith: [3.7 * TW, 170],
  bakery: [7.2 * TW, 170],
  market: [10.7 * TW, 170],
  carp: [139, 378],
  tailor: [333, 378],
}
const SIGN_TOP: Record<Shop, number> = {
  barn: 17,
  smith: 14,
  bakery: 15,
  market: 12,
  carp: 12,
  tailor: 13,
}

export type Building = { k: string; c: number; r: number; d: number; done: boolean; z?: number[] }
/** Height of a building's drawing. */
const heightOf = (b: Building) => (b.k === 'coop' ? 112 : (PA.D[b.k] as unknown as { H: number }).H)
export type Town = {
  ch: number
  barn: number
  wellok: number
  season: number
  water: boolean
  /** Tabitha has come to town: the server sells clothes. */
  tailor: boolean
  /** Shops never visited: their signs swing. */
  fresh: Shop[]
  /** Orders still waiting at the bakery. */
  slips: number
  bl: Building[]
  /** Tiles with a lantern, a star lantern or a lamp: [kind, c, r]. */
  lights: [string, number, number][]
}

/** The shops that stand. */
const standing = (t: Pick<Town, 'tailor'>) => SHOPS.filter((k) => k !== 'tailor' || t.tailor)

export function townOf(farm: Farm): Town {
  const { st, sea } = farm
  return {
    ch: st.ch,
    barn: st.barn,
    wellok: st.wellok,
    season: sea(),
    water: st.well > 0,
    tailor: !!farm.clothes,
    fresh: SHOPS.filter((k) => !st.seen[k]),
    slips: farm.orders().filter((o) => !o.done).length,
    bl: st.bl.map((b) => ({ k: b.k, c: b.c, r: b.r, d: b.d, done: !!b.done, z: b.z })),
    lights: Object.entries(st.t)
      .filter(([, t]) => ['lantern', 'starlantern', 'lamp'].includes(t.o!))
      .map(([k, t]) => {
        const [c, r] = k.split(',').map(Number)
        return [t.o!, c, r]
      }),
  }
}

export type Thing = {
  id: string
  svg: string
  x: number
  y: number
  /** The order in the world (stage.ts). */
  order: number
  /** A sign or a board: it shrinks with this shop, about the shop's own middle. */
  part?: { of: string; x: number; y: number }
  /** Key into clips.json. */
  motion?: string
  /** Smoke off, darker: a shop at night. */
  closed?: boolean
  /** Swings from this point, this many ms one way. */
  swing?: { x: number; y: number; ms: number }
  sparkle?: boolean
}

const size = (svg: string, w: number, h: number) =>
  svg.replace(/width="[\d.]+"/, `width="${w}"`).replace(/height="[\d.]+"/, `height="${h}"`)

/** The lid of the market box, lifted while the box is open. */
const lifted = (svg: string) =>
  svg.replace('<g class="lid">', '<g transform="translate(3 -9) rotate(-13 30 9)">')

export function things(t: Town, shut: boolean, boxOpen: boolean): Thing[] {
  const busy = t.bl.some((b) => !b.done),
    row = Z.row(0)
  const out: Thing[] = [
    {
      id: 'fountain',
      svg: PA.fountain(),
      x: 4 * TW,
      y: 306,
      order: Z.still,
      motion: 'fountain',
    },
    {
      id: 'pond',
      svg: t.wellok ? PA.pond() : PA.dryPond(),
      x: 49 * TW - 5,
      y: GY + 6 * TH,
      order: Z.still,
      motion: t.wellok ? 'pond' : undefined,
    },
  ]
  for (const k of standing(t)) {
    const [x, y] = FRONTS[k],
      fresh = t.fresh.includes(k)
    out.push({
      id: k,
      svg: size(k === 'barn' ? PA.seedBarn() : PA.front(k), 92, k === 'barn' ? 92 : 96),
      x,
      y: k === 'barn' ? y + 2 : y,
      order: row,
      motion: `shop/${k}`,
      closed: shut,
    })
    out.push({
      id: `${k}-sign`,
      part: { of: k, x: x + 46, y: y + 48 },
      svg: size(
        PA.sign(k, fresh, k === 'bakery' ? t.slips : 0),
        k === 'barn' ? 36.8 : 46,
        k === 'barn' ? 31.2 : 39,
      ),
      x: x + (k === 'barn' ? 27.6 : 23),
      y: y + SIGN_TOP[k],
      order: row,
      swing: fresh && !shut ? { x: x + 46, y: y + SIGN_TOP[k], ms: 2400 } : undefined,
      sparkle: fresh && !shut,
    })
    if (shut)
      out.push({
        id: `${k}-closed`,
        part: { of: k, x: x + 46, y: y + 48 },
        svg: CLOSED_BOARD,
        x: x + 31,
        y: y + 52,
        order: row,
        swing: { x: x + 46, y: y + 54, ms: 4800 },
      })
  }
  if (busy) out.push({ id: 'note', svg: NOTE, x: 139 + 36, y: 378 + 62, order: row })
  t.bl.forEach((b, i) => {
    const coop = b.k === 'coop',
      [w, h] = b.z ?? [4, 3],
      H = heightOf(b)
    out.push({
      id: `bl${i}`,
      svg: coop
        ? b.done
          ? PA.coop({ sea: t.season })
          : PA.coopSite(b.d)
        : PA.bigPiece(b.k, w * TW),
      x: b.c * TW,
      y: GY + (b.r + h) * TH - H + 4,
      order: b.k === 'pool' ? Z.flat : Z.row(b.r + h - 1),
      motion: b.k === 'spring' ? 'fountain' : undefined,
    })
  })
  out.push(
    {
      id: 'home',
      svg: size(t.barn ? PA.house(t.ch >= 2) : PA.ruinHouse(), 92, 92),
      x: BN * TW - 4,
      y: GY + 2 * TH - 86,
      order: row,
      motion: t.barn && t.ch >= 2 ? 'house/painted' : undefined,
    },
    {
      id: 'box',
      svg: size(boxOpen ? lifted(PA.box()) : PA.box(), 38, 33),
      x: BX * TW - 4,
      y: GY + 2 * TH - 32,
      order: row + 1,
    },
    {
      id: 'well',
      svg: size(t.wellok ? PA.well(t.water) : PA.ruinWell(), 40, 50),
      x: WL * TW - 6,
      y: GY + 2 * TH - 50,
      order: row,
      motion: t.wellok && t.water ? 'well/water' : undefined,
    },
  )
  return out
}

/** Chimneys of the town's homes: left, top and which one. */
export const chimneys = (ch: number) =>
  [
    [2.2, 396],
    ...(ch >= 3
      ? [
          [8.9, 510],
          [HOME13[0] / TW, HOME13[1] - 62],
        ]
      : []),
  ].map(([c, y]) => [c * TW + 10, y - 6])

/** Lamp light: center, width, height. `asleep`: late at night or shut, only the lamps stay on. */
export function glows(t: Town, asleep: boolean): [number, number, number, number][] {
  return [
    [(BN + 1.5) * TW, 222, 84, 60],
    [(BN + 2.2) * TW, 230, 46, 38],
    [(BX + 0.5) * TW, 236, 44, 34],
    ...(asleep
      ? []
      : [
          [8.2 * TW, 236, 60, 40],
          [1.9 * TW, 222, 84, 60],
          [5.2 * TW, 244, 60, 46],
          [12.3 * TW, 228, 60, 40],
        ]),
    ...LAMPS.map(([x, y]) => [x, y - 24, 46, 46]),
    ...(asleep ? [] : [[2.2 * TW, 440, 50, 40]]),
    ...(t.ch >= 3 && !asleep
      ? [
          [6.6 * TW, 448, 50, 40],
          [HOME13[0] - 8, HOME13[1] - 18, 50, 40],
        ]
      : []),
    ...(t.tailor && !asleep ? [[389, 446, 60, 46]] : []),
    ...(t.ch >= 5 ? [[11.3 * TW, 345, 120, 56]] : []),
    ...t.lights.map(([o, c, r]) =>
      o === 'lamp'
        ? [c * TW + TW / 2, GY + r * TH - 18, 110, 92]
        : [c * TW + TW / 2, GY + r * TH, 52, 46],
    ),
  ] as [number, number, number, number][]
}

export type Target = Shop | 'home' | 'box' | 'well' | 'gate' | { building: number }

/** Something to tap: its drawing's id, what it opens, the design's label and its box in the world. */
export type Spot = {
  id: string
  target: Target
  label: string
  x: number
  y: number
  w: number
  h: number
  order: number
}

/** Every tappable place, the one drawn in front first. */
export function spots(t: Town): Spot[] {
  const row = Z.row(0)
  const at = (
    id: string,
    target: Target,
    label: string,
    [x, y, w, h]: number[],
    order = row,
  ): Spot => ({ id, target, label, x, y, w, h, order })
  return [
    ...standing(t).map((k) => at(k, k, KEEPERS[k][0], [...FRONTS[k], 92, 96])),
    ...t.bl.map((b, i) => {
      const [w, h] = b.z ?? [4, 3],
        H = heightOf(b),
        name = b.k === 'coop' ? (b.done ? 'Chicken coop' : 'Coop being built') : PA.D[b.k].name
      return at(
        `bl${i}`,
        { building: i },
        name,
        [b.c * TW, GY + (b.r + h) * TH - H + 4, w * TW, H],
        b.k === 'pool' ? Z.flat : Z.row(b.r + h - 1),
      )
    }),
    at('home', 'home', 'Your house', [BN * TW - 4, GY + 2 * TH - 86, 92, 92]),
    at('box', 'box', 'Market box', [BX * TW - 4, GY + 2 * TH - 32, 38, 33], row + 1),
    at('well', 'well', 'Well', [WL * TW - 6, GY + 2 * TH - 50, 40, 50]),
    at('gate-home', 'gate', 'Go home', [15.9 * TW - 36, 206, 72, 72], row + 2),
    at('gate-town', 'gate', 'Go to town', [18.3 * TW - 36, 206, 72, 72], row + 2),
  ]
    .reverse()
    .sort((a, b) => b.order - a.order)
}

/** The front-most of `list` under a world point. */
export function under(list: Spot[], x: number, y: number): Spot | undefined {
  'worklet'
  for (const s of list) if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return s
}

export const mornings = (d: number) =>
  DAYS_TO_BUILD - d === 1 ? 'One more morning' : `${DAYS_TO_BUILD - d} more mornings`
