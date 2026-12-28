/**
 * The rules of the pasture, with no screen in them. Checked move by move against the design lab (engine/farm.test.ts replays
 * recorded games). A screen calls an action, plays what `fx` says, then draws `farm.st`.
 *
 * Every action answers { ok, say?, fx }. `say` is the line the player sees. Coins move only through `tx`, which also queues
 * the event the server prices again (SQL pasture_commit).
 */
import { PA } from '../art'
import type { Clothes, PastureEvent } from '../types'
import { giftPacks, type Gift, type Pack } from './gifts'

export const DAWN = 6,
  TW = 28,
  TH = 22,
  COLS = 80,
  ROWS = 19,
  GY = 204,
  TOWN = 16
/** Columns of the house, the market box and the well (rows 0 and 1). Road: row 2. */
export const BN = 71,
  BX = 74,
  WL = 77
const { C, D, E } = PA
export const CAP: number[] = E.cap
export const MIXN = 4,
  DAYS_TO_BUILD = 3,
  MAX_HENS = 4,
  NAME_MAX = 12,
  UNDO = 25
export const COSTS = { barn: [50, 25], well: [10, 10] } as const
const KEEP = [
  [BN, 0, 3, 2],
  [BX, 1, 1, 1],
  [WL, 0, 1, 2],
  [49, 6, 5, 3],
  [17, 0, 3, 2],
]
const HP: Record<string, number> = { weed: 1, stone: 2, stump: 3, tree: 4 }
const SWING: Record<string, number> = { weed: 1, stone: 2, stump: 2, tree: 2, hoe: 1, water: 1 }
const RIGHT: Record<string, Tool> = { weed: 'hoe', stone: 'pick', stump: 'axe', tree: 'axe' }
const YIELD: Record<string, ['wood' | 'stone', number]> = {
  tree: ['wood', 10],
  stump: ['wood', 5],
  stone: ['stone', 5],
}
export const FEED = ['wheat', 'barley', 'millet', 'corn']
const NEAR: [number, number, string][] = [
  [70, 5, 'tree'],
  [73, 9, 'tree'],
  [76, 6, 'tree'],
  [71, 13, 'tree'],
  [74, 5, 'stump'],
  [70, 8, 'stump'],
  [76, 11, 'stump'],
  [72, 11, 'stump'],
  [72, 7, 'stone'],
  [75, 8, 'stone'],
  [70, 11, 'stone'],
  [74, 12, 'stone'],
  [76, 14, 'stone'],
  [71, 15, 'stone'],
  [73, 4, 'stone'],
  [71, 6, 'weed'],
  [75, 10, 'weed'],
  [73, 14, 'weed'],
  [72, 9, 'weed'],
]

export type Tool = 'hand' | 'hoe' | 'axe' | 'pick' | 'water' | 'seed'
export type Plant = {
  id: string
  g: number
  picks: number
  k?: number
  mx?: number
  big?: boolean | null
}
/** d debris (hp left) · s soil (w watered today, with or without p, its plant) · o a placed piece */
export type Tile = { d?: string; hp?: number; s?: number; w?: number; p?: Plant; o?: string }
export type Building = {
  k: string
  c: number
  r: number
  z?: [number, number]
  d: number
  done: number
}
export type Hen = { id: number; c: string; n: string }
export type Count = Record<string, number>
export type State = {
  v: number
  en: number
  met: Count
  look: Count
  bl: Building[]
  plan: string | null
  built: string | null
  hm: Count
  hens: Hen[]
  hid?: number
  eggs: Count
  fed: Count
  pend: number
  bread: number
  ovens: Count
  well: number
  barn: number
  wellok: number
  g: number
  own: Count
  mat: Count
  seen: Count
  cnt: Count
  /** What came into the bag since the player last opened it, by `newKey`. */
  news: Count
  place: 'farm' | 'town'
  nav: number
  can: number
  sharp: number
  wide: number
  spout: number
  decor: Count
  orders: Count
  day: number
  fd: number
  coins: number
  seeds: Count
  bag: Count
  box: Count
  shipped: Count
  earned: number
  water: number
  goals: number
  ch: number
  sel: string
  tool: Tool
  t: Record<string, Tile>
  intro: number
  report: { box: Count; sum: number } | null
  turned?: { i: number; got: number; back: number } | null
}
/** What to play. The screen owns how it looks; reference/motion.md names each one. */
export type Fx =
  | { t: 'puff'; c: number; r: number; color: string; n: number }
  | { t: 'shake' | 'plant' | 'water' | 'soil' | 'place' | 'lift'; c: number; r: number }
  | { t: 'pick'; c: number; r: number; k: string; n: number }
  | { t: 'gain'; c: number; r: number; k: 'wood' | 'stone' | 'mixed'; n: number }
  | { t: 'tired' | 'eat' | 'well' }
export type Result = { ok: boolean; say?: string; fx: Fx[] }

export const key = (c: number, r: number) => `${c},${r}`
export const add = (o: Count, k: string, n = 1) => {
  o[k] = (o[k] || 0) + n
  if (o[k] <= 0) delete o[k]
}
/** One thing in the bag: its kind (seed, crop, food, decor, mat) and its own key. */
export const newKey = (t: string, k: string) => `${t}:${k}`
export const total = (o: Count) => Object.values(o).reduce((a, b) => a + b, 0)
export const worth = (o: Count) => Object.entries(o).reduce((a, [k, n]) => a + n * C[k].sell, 0)
const no = (say?: string): Result => ({ ok: false, say, fx: [] })
const yes = (fx: Fx[] = [], say?: string): Result => ({ ok: true, say, fx })
const lcg = (s: number) => () => (s = (s * 9301 + 49297) % 233280) / 233280
const inBox = (c: number, r: number, [x, y, w, h]: number[]) =>
  c >= x && c < x + w && r >= y && r < y + h

function wild() {
  const t: Record<string, Tile> = {}
  NEAR.forEach(([c, r, d]) => (t[key(c, r)] = { d, hp: HP[d] }))
  const rnd = lcg(57)
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const v = rnd(),
        w = rnd()
      if (
        c < TOWN + 1 ||
        r === 2 ||
        KEEP.some((k) => inBox(c, r, k)) ||
        (c >= 69 && c <= 77 && r >= 3 && r <= 15)
      )
        continue
      if (v < (c < 46 ? 0.32 : c < 64 ? 0.28 : 0.2)) {
        const d = w < 0.45 ? 'weed' : w < 0.68 ? 'stone' : w < 0.86 ? 'stump' : 'tree'
        t[key(c, r)] = { d, hp: HP[d] }
      }
    }
  return t
}

export const fresh = (fd: number): State => ({
  v: 60,
  en: 100,
  met: {},
  look: {},
  bl: [],
  plan: null,
  built: null,
  hm: {},
  hens: [],
  eggs: {},
  fed: {},
  pend: 0,
  bread: 0,
  ovens: {},
  well: 0,
  barn: 0,
  wellok: 0,
  g: 0,
  own: {},
  mat: {},
  seen: {},
  cnt: { dig: 0, plant: 0, water: 0, pick: 0, night: 0, town: 0, buy: 0, fill: 0 },
  news: {},
  place: 'farm',
  nav: 1,
  can: 0,
  sharp: 0,
  wide: 0,
  spout: 0,
  decor: {},
  orders: {},
  day: 1,
  fd,
  coins: 20,
  seeds: {},
  bag: {},
  box: {},
  shipped: {},
  earned: 0,
  water: 0,
  goals: 0,
  ch: 1,
  sel: 'wheat',
  tool: 'hand',
  t: wild(),
  intro: 0,
  report: null,
})

export type Order = { i: number; k: string; n: number; pay: number; done: boolean }
type Held = {
  k: string
  c: number
  r: number
  w: number
  h: number
  from?: { c: number; r: number; b?: Building }
}

export class Farm {
  st: State
  /** Coin events not yet handed to the save. */
  events: PastureEvent[] = []
  /** Build mode: the piece in hand, and what Undo goes back to. */
  held: Held | null = null
  undo: string[] = []
  /** What Tabitha has sold. The server keeps it; null while it has no clothes shop. */
  clothes: Clothes | null = null

  /** `saved` may lack fields that are newer than it: they get their defaults. */
  constructor(
    fd: number,
    saved?: Partial<State> | null,
    private rnd: () => number = Math.random,
  ) {
    this.st = Object.assign(fresh(fd), saved ?? {})
  }

  // ------------------------------------------------------------------ reading
  sea = (d = this.st.day) => Math.floor((d - 1) / PA.LEN) % 4
  dayOfSeason = (d = this.st.day) => ((d - 1) % PA.LEN) + 1
  seasonName = (d = this.st.day): string => PA.SEASONS[this.sea(d)].name
  maxEnergy = () => 100 + (this.st.ch - 1) * 10
  cap = () => CAP[this.st.can]
  unlocked = (id: string) => (C[id].ch ?? 1) <= this.st.ch
  inSeason = (id: string): boolean => C[id].s.includes(this.sea())
  canPlant = (id: string) => !!(C[id].mix || C[id].tree) || this.inSeason(id)
  /** What a mixed seed can become: the three cheapest of the season. */
  mixPool = (): string[] =>
    PA.seasonal(this.sea())
      .filter((k: string) => this.unlocked(k) && !C[k].tree)
      .slice(0, 3)
  /** A grown tree outside its season: no fruit, no water needed. */
  rests = (p: Plant) => !!C[p.id].tree && !this.inSeason(p.id) && p.g >= C[p.id].n - 1
  /** 0 sown · 1 sprout · 2 growing · 3 ripe · 4 a picked tree · -1 none. `w`: watered today. */
  stage = (p?: Plant, w?: number) => {
    if (!p) return -1
    const c = C[p.id]
    return p.g >= c.n ? 3 : c.tree && p.k ? 4 : p.g === 0 ? (w ? 1 : 0) : 2
  }
  ripe = (p?: Plant) => !!p && this.stage(p) === 3
  thirsty = (t?: Tile) => !!t?.p && !t.w && !this.ripe(t.p) && !this.rests(t.p)
  /** Turned soil takes water before its seeds do: it stays wet until dawn. */
  takesWater = (t?: Tile) => this.thirsty(t) || (!!t?.s && !t.p && !t.w)
  /** How many of one thing in the bag the player has not seen there yet. What was sold or sown since is gone. */
  newOf = (t: string, k: string) => {
    const { seeds, bag, decor, mat, bread } = this.st
    const held = t === 'food' ? bread : { seed: seeds, crop: bag, decor, mat }[t]?.[k]
    return Math.min(this.st.news[newKey(t, k)] || 0, held || 0)
  }
  /** The number on the bag. */
  newCount = () =>
    Object.keys(this.st.news).reduce((n, id) => {
      const [t, k] = id.split(':')
      return n + this.newOf(t, k)
    }, 0)
  at = (c: number, r: number): Tile | undefined => this.st.t[key(c, r)]
  kept = (c: number, r: number) =>
    KEEP.some((k) => inBox(c, r, k)) ||
    this.st.bl.some((b) => inBox(c, r, [b.c, b.r, ...(b.z ?? [4, 3])]))
  /** Can this tile be worked at all? */
  open = (c: number, r: number) =>
    c >= TOWN + 1 && c < COLS && r >= 0 && r < ROWS && r !== 2 && !this.kept(c, r)
  /** Has the tool in hand a job here? If not, a swipe moves the view and a tap explains. */
  useful(c: number, r: number) {
    if (!this.open(c, r)) return false
    const t = this.at(c, r),
      k = this.st.tool
    if (t?.p && this.ripe(t.p)) return true
    if (k === 'hoe') return !t || t.d === 'weed'
    if (k === 'axe') return !!t && (t.d === 'weed' || RIGHT[t.d ?? ''] === 'axe')
    if (k === 'pick')
      return !!t && (t.d === 'weed' || t.d === 'stone' || !!(t.s && !t.p && this.st.g >= 99))
    if (k === 'water') return this.takesWater(t) && this.st.water > 0
    if (k === 'seed')
      return !!(t?.s && !t.p && this.st.seeds[this.st.sel] && this.canPlant(this.st.sel))
    return false
  }
  goal = () => E.goal[this.st.ch] as number | undefined
  /** The chapter's goal is earned and its scene has not played. */
  chapterReady = () => this.st.ch < 5 && this.st.earned >= (this.goal() ?? Infinity)
  building = () => this.st.bl.find((b) => !b.done)
  foods(): { k: string; n: number; name: string; energy: number; sells?: number }[] {
    const { bread, bag } = this.st
    return [
      ...(bread ? [{ k: 'bread', n: bread, name: 'Hattie’s bread', energy: 30 }] : []),
      ...(PA.goods() as string[])
        .filter((k) => bag[k] && C[k].eat)
        .sort((a, b) => C[b].eat! - C[a].eat!)
        .map((k) => ({ k, n: bag[k], name: C[k].name, energy: C[k].eat!, sells: C[k].sell })),
    ]
  }
  orders(): Order[] {
    const ks = (PA.seasonal(this.sea()) as string[]).filter((k) => this.unlocked(k) && !C[k].tree),
      o: Order[] = []
    for (let i = 0; i < E.orders(this.st.goals || 0); i++) {
      const k = ks[(this.st.day * 2 + i * (ks.length > 4 ? 3 : 1)) % ks.length]
      if (o.some((x) => x.k === k)) continue
      const n = Math.max(1, Math.round(E.ordBase[this.st.ch] / C[k].sell)),
        j = o.length
      o.push({
        i: j,
        k,
        n,
        pay: Math.round(C[k].sell * n * E.ordMul),
        done: !!this.st.orders[`${this.st.day}:${j}`],
      })
    }
    return o
  }
  tools() {
    const { can, sharp, wide, spout } = this.st
    return [
      { k: 'can', price: [...E.can, 0][can] as number, done: can > 2 },
      { k: 'sharp', price: E.sharp as number, done: !!sharp },
      { k: 'wide', price: E.wide as number, done: !!wide },
      { k: 'spout', price: E.spout as number, done: !!spout },
    ]
  }

  // ------------------------------------------------------------------ the field
  private tx(e: Omit<PastureEvent, 'd'>) {
    const earns = e.t === 'sale' || e.t === 'order'
    this.st.coins += earns || e.t === 'gift' ? e.c : -e.c
    if (earns) this.st.earned += e.c // the coins in a gift open no chapter
    this.events.push({ ...e, d: this.st.day })
  }
  /** Into the bag, and new there. */
  private got(t: 'seed' | 'crop' | 'decor' | 'mat', k: string, n = 1) {
    const { seeds, bag, decor, mat, news } = this.st
    add({ seed: seeds, crop: bag, decor, mat }[t], k, n)
    add(news, newKey(t, k), n)
  }
  private spend(n: number) {
    if (this.st.en < n) return false
    this.st.en -= n
    return true
  }
  private tired = (): Result => ({
    ok: false,
    say: 'Too tired. Eat something, or rest until morning.',
    fx: [{ t: 'tired' }],
  })

  /** One tile, one action: the same for a tap and for every tile a drag crosses. */
  act(c: number, r: number): Result {
    if (!this.open(c, r)) return no()
    const { st } = this,
      t = this.at(c, r)
    if (t?.p && this.ripe(t.p)) return this.pick(c, r)
    switch (st.tool) {
      case 'hoe': {
        const res = this.hoe(c, r)
        if (st.wide && !(t && (t.d || t.o)))
          for (const d of [-1, 1])
            if (this.open(c, r + d) && !this.at(c, r + d) && this.at(c, r)?.s)
              res.fx.push(...this.hoe(c, r + d, true).fx)
        return res
      }
      case 'axe':
        return t?.d ? this.swing(c, r, 'axe') : no()
      case 'pick':
        if (t?.d) return this.swing(c, r, 'pick')
        if (!t?.s || t.p) return no()
        if (!this.spend(1)) return this.tired()
        delete st.t[key(c, r)]
        return yes([{ t: 'puff', c, r, color: '#8FA85A', n: 6 }])
      case 'seed':
        if (t?.s && !t.p) return this.plant(c, r)
        return !t || t.d ? no('Seeds need turned soil. Use the hoe first.') : no()
      case 'water': {
        const res = this.takesWater(t)
          ? this.pour(c, r)
          : t?.p && this.rests(t.p)
            ? no(
                `${C[t.p.id].name} is resting. It wakes in ${PA.SEASONS[C[t.p.id].s[0]].name.toLowerCase()}.`,
              )
            : no()
        if (st.spout)
          for (const d of [-1, 1])
            if (
              this.open(c, r + d) &&
              this.takesWater(this.at(c, r + d)) &&
              st.water &&
              this.at(c, r)?.w
            )
              res.fx.push(...this.pour(c, r + d, true).fx)
        return res
      }
      default:
        return no()
    }
  }
  /** A tap with empty hands: picks what is ripe, takes the right tool for debris, or explains. */
  tapHand(c: number, r: number): Result {
    if (!this.open(c, r)) return no()
    const { st } = this,
      t = this.at(c, r)
    if (!t) return no()
    if (t.d) {
      let k: Tool | '' = RIGHT[t.d]
      if (!st.own[k]) k = t.d === 'weed' ? 'axe' : ''
      if (!k) return no('That needs a pickaxe. Barnaby has one.')
      st.tool = k
      return this.swing(c, r, k)
    }
    if (t.o) return no(`${D[t.o].name}. Open Tools, then Build, to move it.`)
    if (!t.p) {
      st.tool = 'seed'
      return yes()
    }
    if (this.ripe(t.p)) return this.pick(c, r)
    const crop = C[t.p.id],
      left = crop.n - t.p.g
    if (this.rests(t.p))
      return no(
        `${crop.name}: resting until ${PA.SEASONS[crop.s[0]].name.toLowerCase()}. No water needed.`,
      )
    return no(
      `${crop.name}: ${left === 1 ? 'one more night' : `${left} more nights`}. ${t.w ? 'Watered for today.' : 'It needs water first.'}`,
    )
  }
  private hoe(c: number, r: number, free = false): Result {
    const t = this.at(c, r)
    if (t?.o) return no()
    if (t?.d) return this.swing(c, r, 'hoe')
    if (t?.s) return no()
    if (!free && !this.spend(SWING.hoe)) return this.tired()
    this.st.t[key(c, r)] = { s: 1, w: 0 }
    this.st.cnt.dig++
    return yes([
      { t: 'soil', c, r },
      { t: 'puff', c, r, color: '#8A6238', n: 6 },
    ])
  }
  private swing(c: number, r: number, k: Tool): Result {
    const { st } = this,
      t = this.at(c, r)!,
      was = t.d!
    if (was !== 'weed' && RIGHT[was] !== k)
      return {
        ok: false,
        say:
          was === 'stone'
            ? 'Stones need the pickaxe.'
            : was === 'tree'
              ? 'Trees need the axe.'
              : 'Stumps need the axe.',
        fx: [{ t: 'shake', c, r }],
      }
    if (!this.spend(SWING[was])) return this.tired()
    t.hp! -= st.sharp ? 4 : 1
    const fx: Fx[] = [
      {
        t: 'puff',
        c,
        r,
        color: { weed: '#A39A55', stone: '#AEB5B6', stump: '#9A6B40', tree: '#8D7A68' }[was]!,
        n: was === 'weed' ? 6 : 9,
      },
    ]
    if (t.hp! > 0) return yes([...fx, { t: 'shake', c, r }])
    delete st.t[key(c, r)]
    const y = YIELD[was]
    if (y) {
      this.got('mat', y[0], y[1])
      fx.push({ t: 'gain', c, r, k: y[0], n: y[1] })
    } else if ((c * 7 + r * 13) % 3 === 0) {
      this.got('seed', 'mixed')
      fx.push({ t: 'gain', c, r, k: 'mixed', n: 1 })
    }
    return yes(fx)
  }
  private plant(c: number, r: number): Result {
    const { st } = this,
      mixed = st.sel === 'mixed'
    let id = st.sel
    if (!st.seeds[id])
      return no(
        mixed
          ? 'No mixed seeds left. Pull weeds to find more, or wait for morning.'
          : 'That packet is empty. Pick another below.',
      )
    if (!this.canPlant(id))
      return no(
        `${C[id].name} grows in ${C[id].s.map((i: number) => PA.SEASONS[i].name.toLowerCase()).join(' and ')}. The seeds will keep.`,
      )
    add(st.seeds, id, -1)
    if (mixed) {
      const pool = this.mixPool()
      id = pool[Math.floor(this.rnd() * pool.length)]
    }
    const t = this.at(c, r)!
    st.cnt.plant++
    if (t.w) st.cnt.water++ // watered first: it counts once there is something to water
    t.p = { id, g: 0, picks: 0, ...(mixed ? { mx: 1 } : null) }
    return yes([{ t: 'plant', c, r }])
  }
  dryWell = () =>
    this.st.goals < 3
      ? 'The well is dry. Each Today goal you finish adds a full can.'
      : 'The well is dry until morning.'
  private pour(c: number, r: number, free = false): Result {
    const { st } = this
    if (!st.water)
      return no(st.well ? 'The can is empty. Tap the well to fill it.' : this.dryWell())
    if (!free && !this.spend(SWING.water)) return this.tired()
    const t = this.at(c, r)!
    if (t.p) st.cnt.water++
    st.water--
    t.w = 1
    return yes([{ t: 'water', c, r }])
  }
  private pick(c: number, r: number): Result {
    const { st } = this,
      t = this.at(c, r)!,
      p = t.p!,
      crop = C[p.id],
      n = crop.giant && p.big ? 2 : 1
    p.k = 1
    p.big = null
    this.got('crop', p.id, n)
    p.picks++
    st.cnt.pick++
    if (crop.re && (crop.picks === 0 || p.picks < crop.picks!)) p.g = crop.n - crop.re
    else delete t.p
    return yes([
      { t: 'pick', c, r, k: p.id, n },
      { t: 'puff', c, r, color: '#FFE58A', n: 5 },
    ])
  }
  drawWater(): Result {
    const { st } = this,
      need = this.cap() - st.water
    if (!st.own.water) return no()
    if (st.tool !== 'water')
      return no(st.well ? 'Take the can in hand, then tap the well to fill it.' : this.dryWell())
    if (!need) return no('The can is full.')
    if (!st.well) return no(this.dryWell())
    const n = Math.min(need, st.well)
    st.well -= n
    st.water += n
    st.cnt.fill = 1
    return yes([{ t: 'well' }])
  }
  eat(k: string): Result {
    const { st } = this,
      f = this.foods().find((x) => x.k === k)
    if (!f || st.en >= this.maxEnergy()) return no()
    if (k === 'bread') st.bread--
    else add(st.bag, k, -1)
    this.gain(f.energy)
    return yes([{ t: 'eat' }])
  }
  gain(n: number) {
    this.st.en = Math.min(this.maxEnergy(), this.st.en + n)
  }

  // ------------------------------------------------------------------ box, house, well, story
  /** n > 0 puts in, n < 0 takes out. */
  boxMove(k: string, n: number) {
    n = n > 0 ? Math.min(n, this.st.bag[k] || 0) : -Math.min(-n, this.st.box[k] || 0)
    if (!n) return
    add(this.st.bag, k, -n)
    add(this.st.box, k, n)
  }
  boxAll() {
    Object.keys(this.st.bag).forEach((k) => this.boxMove(k, this.st.bag[k]))
  }
  canRebuild = (k: 'barn' | 'well') =>
    (this.st.mat.wood || 0) >= COSTS[k][0] && (this.st.mat.stone || 0) >= COSTS[k][1]
  /** The house (`barn`) or the well. Call `finishRebuild` when the hammering ends. */
  startRebuild(k: 'barn' | 'well') {
    if (!this.canRebuild(k)) return false
    this.st.mat.wood -= COSTS[k][0]
    this.st.mat.stone -= COSTS[k][1]
    this.st.tool = 'hand'
    return true
  }
  finishRebuild(k: 'barn' | 'well') {
    const { st } = this
    if (k === 'barn') {
      st.barn = 1
      st.own.hoe = st.own.seed = 1
      st.en = this.maxEnergy()
      this.got('seed', 'wheat', 6)
      st.sel = 'wheat'
    } else {
      st.wellok = 1
      st.own.water = 1
      st.water = 0
      st.well = this.cap() * (1 + (st.goals || 0))
    }
  }
  /** Puts a gift from the rest of the app into the bag. The save that carries its event claims it (once, SQL pasture_commit). */
  gift(g: Gift): Pack[] {
    const packs = giftPacks(g, this.st)
    packs.forEach((p) => this.got(D[p.k] ? 'decor' : 'seed', p.k, p.n))
    if (packs.some((p) => D[p.k])) this.st.own.build = 1
    this.tx({ t: 'gift', id: g.id, c: g.c.coins ?? 0 })
    return packs
  }
  /** Coins from last night's haul. */
  collect() {
    const { st } = this,
      r = st.report
    if (!r) return
    st.report = null
    this.tx({ t: 'sale', box: r.box, c: r.sum })
    Object.entries(r.box).forEach(([k, n]) => add(st.shipped, k, n))
  }
  /** Set when the goal is reached; the chapter scene survives leaving the app. */
  reachChapter() {
    if (!this.chapterReady()) return false
    this.st.pend = this.st.ch + 1
    return true
  }
  openChapter(n = this.st.pend) {
    this.st.pend = n
    this.st.ch = n
    this.st.en = Math.min(this.maxEnergy(), this.st.en + 30)
  }
  closeChapter() {
    this.st.pend = 0
  }
  /** The first talk of a farm day gives 3 energy when its card closes. False: just a hello. */
  meet(id: string) {
    if (this.st.met[id] === this.st.day) return false
    this.st.met[id] = this.st.day
    return true
  }

  // ------------------------------------------------------------------ shops
  buySeed(k: string, n = 1): Result {
    const c = C[k],
      { st } = this
    if (!this.unlocked(k) || !this.inSeason(k) || st.coins < c.price * n) return no()
    this.tx({ t: 'seed', k, n, c: c.price * n })
    st.cnt.buy = 1
    this.got('seed', k, n)
    st.sel = k
    return yes()
  }
  buyTool(k: string): Result {
    const t = this.tools().find((x) => x.k === k)!,
      { st } = this
    if (t.done) return no('You already carry the best one I make.')
    if (st.coins < t.price) return no('Not enough coins yet. It will keep.')
    this.tx({ t: 'tool', k, c: t.price })
    if (k === 'can') st.can++
    else st[k as 'sharp' | 'wide' | 'spout'] = 1
    return yes([], 'There. Feel the weight of that!')
  }
  buyPiece(k: string): Result {
    const d = D[k],
      { st } = this,
      first = !st.own.build
    if (!d.price) return no()
    if (st.coins < d.price) return no('A few more coins, love.')
    this.tx({ t: 'piece', k, c: d.price })
    this.got('decor', k, d.pack || 1)
    st.own.build = 1
    return yes([], first ? 'Lovely! You will find Build in your tools at home.' : undefined)
  }
  buyBread(): Result {
    const { st } = this,
      n = st.ovens[st.day] || 0
    if (n >= 3) return no('That was the last loaf, dear. More in the morning.')
    if (st.coins < E.bread) return no('Not quite enough, dear.')
    this.tx({ t: 'bread', c: E.bread })
    st.ovens = { [st.day]: n + 1 }
    st.bread++
    add(st.news, newKey('food', 'bread'))
    return yes([], 'Still warm. Eat it when your legs give out.')
  }
  buyMat(m: 'wood' | 'stone'): Result {
    const c = m === 'wood' ? E.wood10 : E.stone10
    if (this.st.coins < c) return no('Not quite enough. Trees are free, mind.')
    this.tx({ t: 'mat', k: m, c })
    this.got('mat', m, 10)
    return yes([], 'Straight-grained. Good stuff.')
  }
  /** Mends the streak's missed `day` (YYYY-MM-DD). Bought outside the pasture; like all spending it leaves `earned` alone. */
  repair(day: string): Result {
    if (this.st.coins < E.repair) return no()
    this.tx({ t: 'repair', id: day, c: E.repair })
    return yes()
  }
  /** What one thing costs here and now. `ch`: the chapter that opens it, once it is not open yet. Null: never sold. */
  wear(k: string): { price: number; owned: boolean; ch?: number } | null {
    const [price, ch] = (E.wear[k] ?? []) as number[]
    if (!price || !this.clothes) return null
    const free = this.clothes.free && ch === 1 && !k.startsWith('wool:')
    return {
      price: free ? 0 : price,
      owned: this.clothes.have.includes(k),
      ch: ch > this.st.ch ? ch : undefined,
    }
  }
  buyWear(k: string): Result {
    const w = this.wear(k)
    if (!w || !this.clothes) return no()
    if (w.owned) return no('That one is yours already.')
    if (w.ch) return no(`Oh, that one is still on my table. It opens in chapter ${w.ch}.`)
    if (this.st.coins < w.price) return no('Not quite enough coins. I will keep it on the hook.')
    this.tx({ t: 'wear', k, c: w.price })
    this.clothes = { have: [...this.clothes.have, k], free: this.clothes.free && !!w.price }
    return yes()
  }
  deliver(i: number): Result {
    const o = this.orders()[i],
      { st } = this
    if (!o || o.done) return no()
    if ((st.bag[o.k] || 0) < o.n)
      return no(`Bring me ${o.n} ${C[o.k].name.toLowerCase()} when you can.`)
    add(st.bag, o.k, -o.n)
    st.orders[`${st.day}:${i}`] = 1
    this.tx({ t: 'order', i, k: o.k, n: o.n, c: o.pay })
    return yes([], 'Oh, these are perfect! Here you go, dear.')
  }
  static cleanName = (s: string) => s.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX)
  canBuyHen(): Result {
    if (this.st.hens.length >= MAX_HENS) return no('Four hens, four nests. The coop is full.')
    if (this.st.coins < E.hen) return no('Save up a little. She will wait.')
    return yes([], 'Good choice. What will you call her?')
  }
  /** Coins move only once she has a name. She has eaten today. */
  buyHen(color: string, name: string): Result {
    const n = Farm.cleanName(name),
      { st } = this
    if (!n || !this.canBuyHen().ok) return no()
    this.tx({ t: 'hen', c: E.hen })
    st.hid = (st.hid || 0) + 1
    st.hens.push({ id: st.hid, c: color, n })
    st.fed[st.hid] = 1
    return yes([], `${n} it is! She will be in the coop when you get home. She has eaten today.`)
  }
  renameHen(id: number, name: string): Result {
    const n = Farm.cleanName(name),
      h = this.st.hens.find((x) => x.id === id)
    if (!n || !h) return no()
    h.n = n
    return yes([], `${n}. Yes, that suits her.`)
  }

  // ------------------------------------------------------------------ the coop
  /** One seed or grain for each hungry hen, as far as it goes. Answers how many ate. */
  feed() {
    const { st } = this
    let g = 0
    for (const h of st.hens.filter((x) => !st.fed[x.id])) {
      const k = FEED.find((x) => st.bag[x])
      if (k) add(st.bag, k, -1)
      else if (st.seeds.mixed) add(st.seeds, 'mixed', -1)
      else break
      st.fed[h.id] = 1
      g++
    }
    return g
  }
  takeEgg(i: number) {
    const h = this.st.hens[i]
    if (!h || !this.st.eggs[h.id]) return false
    delete this.st.eggs[h.id]
    this.got('crop', 'egg')
    return true
  }

  // ------------------------------------------------------------------ building
  sizeOf = (k: string): [number, number] => (k === 'coop' ? [4, 3] : (D[k].big ?? [1, 1]))
  clear(c: number, r: number, w: number, h: number) {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (!this.open(c + x, r + y) || this.at(c + x, r + y)) return false
    return true
  }
  /** The clear spot nearest to column m, for a new ghost. */
  spot(w: number, h: number, m: number): [number, number] {
    let best: number[] | null = null
    for (let r = 0; r <= ROWS - h; r++)
      for (let c = TOWN + 1; c <= COLS - w; c++)
        if (this.clear(c, r, w, h)) {
          const d = Math.abs(c + w / 2 - m) + Math.abs(r - 6) * 1.5
          if (!best || d < best[2]) best = [c, r, d]
        }
    return best ? [best[0], best[1]] : [Math.max(TOWN + 1, Math.round(m) - 2), 5]
  }
  canOrderCoop = () =>
    this.st.coins >= E.coop &&
    (this.st.mat.wood || 0) >= E.coopWood &&
    (this.st.mat.stone || 0) >= E.coopStone
  orderCoop(c: number, r: number): Result {
    if (!this.clear(c, r, 4, 3)) return no()
    this.st.plan = null
    if (!this.canOrderCoop()) return no('Not enough for the coop any more.')
    this.tx({ t: 'coop', c: E.coop })
    this.st.mat.wood -= E.coopWood
    this.st.mat.stone -= E.coopStone
    this.st.bl.push({ k: 'coop', c, r, d: 0, done: 0 })
    return yes()
  }
  /** How many can be made on the spot from gathered wood or stone. */
  made = (k: string) => {
    const m = D[k].mk
    return m
      ? Math.floor(Math.min(...Object.entries(m).map(([a, n]) => (this.st.mat[a] || 0) / n)))
      : 0
  }
  avail = (k: string) => (this.st.decor[k] || 0) + this.made(k)
  private take(k: string) {
    if (this.st.decor[k]) return add(this.st.decor, k, -1)
    Object.entries(D[k].mk ?? {}).forEach(([a, n]) => (this.st.mat[a] -= n))
  }
  canPut(c: number, r: number, k: string) {
    if (!this.open(c, r)) return false
    const t = this.at(c, r)
    return !t || !!(t.o && t.o !== k && D[k].line && D[k].flat && D[t.o].line && D[t.o].flat)
  }
  private shot = () =>
    JSON.stringify({ t: this.st.t, decor: this.st.decor, mat: this.st.mat, bl: this.st.bl })
  /** Before each stroke. */
  snap() {
    this.undo.push(this.shot())
    if (this.undo.length > UNDO) this.undo.shift()
  }
  /** After a stroke that changed nothing. */
  unsnap() {
    if (this.undo[this.undo.length - 1] === this.shot()) this.undo.pop()
  }
  undoLast() {
    if (this.held) return this.drop(false)
    const u = this.undo.pop()
    if (u) Object.assign(this.st, JSON.parse(u))
  }
  put(c: number, r: number, k: string): Result {
    if (!this.canPut(c, r, k)) return no()
    const d = D[k]
    if (!this.avail(k))
      return no(
        d.mk
          ? `Out of ${d.name.toLowerCase()}. Gather more ${d.mk.wood ? 'wood' : 'stone'}, or buy a stack from Lydia.`
          : `That was the last one.${d.price ? ' Lydia sells more in town.' : ''}`,
      )
    const t = this.at(c, r)
    if (t?.o) add(this.st.decor, t.o)
    this.take(k)
    this.st.t[key(c, r)] = { o: k }
    return yes([{ t: 'place', c, r }])
  }
  putAway(c: number, r: number): Result {
    const t = this.at(c, r)
    if (!t?.o || this.kept(c, r)) return no()
    add(this.st.decor, t.o)
    delete this.st.t[key(c, r)]
    return yes([
      { t: 'lift', c, r },
      { t: 'puff', c, r, color: '#CDBB98', n: 6 },
    ])
  }
  buildingAt = (c: number, r: number) =>
    this.st.bl.findIndex((b) => inBox(c, r, [b.c, b.r, ...(b.z ?? [4, 3])]))
  /** A tap in build mode. `k`: the piece picked in the tray. */
  buildTap(mode: 'place' | 'move' | 'away', c: number, r: number, k: string | null): Result {
    const { st } = this,
      t = this.at(c, r),
      i = this.buildingAt(c, r)
    const fixed = () =>
      no(
        c >= BN && r < 3 ? 'Your house, the box and the well stay put.' : 'That stays where it is.',
      )
    if (this.held) {
      this.moveHeld(c - (this.held.w >> 1), r - (this.held.h >> 1))
      return yes()
    }
    if (mode === 'place') {
      if (!k) return no('Pick a piece below first.')
      if (!this.avail(k)) return no(D[k].price ? 'Lydia sells these in town.' : 'That was the last one.')
      if (D[k].big) {
        this.snap()
        const [w, h] = D[k].big!
        this.held = {
          k,
          w,
          h,
          c: Math.max(TOWN + 1, Math.min(COLS - w, c)),
          r: Math.min(ROWS - h, r),
        }
        return yes()
      }
      if (!this.canPut(c, r, k))
        return t
          ? no(
              t.o
                ? 'Something is already there.'
                : t.s
                  ? 'That is garden soil. Smooth it with the pickaxe first.'
                  : 'Clear that away first.',
            )
          : fixed()
      this.snap()
      const res = this.put(c, r, k)
      this.unsnap()
      return res
    }
    if (i >= 0) {
      const b = st.bl[i]
      if (b.k === 'coop') {
        if (!b.done) return no('Noa is still working on that.')
        if (mode === 'away') return no('The hens live there. You can move it instead.')
      }
      this.snap()
      st.bl.splice(i, 1)
      if (mode === 'away') {
        add(st.decor, b.k)
        return yes([], `${D[b.k].name} is back in your bag.`)
      }
      const [w, h] = this.sizeOf(b.k)
      this.held = { k: b.k, c: b.c, r: b.r, w, h, from: { c: b.c, r: b.r, b } }
      return yes()
    }
    if (t?.o && mode === 'move') {
      this.snap()
      delete st.t[key(c, r)]
      const [w, h] = this.sizeOf(t.o)
      this.held = { k: t.o, c, r, w, h, from: { c, r } }
      return yes([{ t: 'lift', c, r }])
    }
    if (t?.o && mode === 'away') {
      this.snap()
      return this.putAway(c, r)
    }
    if (this.kept(c, r)) return fixed()
    return t && (t.p || t.s) ? no('Crops and soil stay where they are.') : no()
  }
  moveHeld(c: number, r: number) {
    if (!this.held) return
    this.held.c = Math.max(TOWN + 1, Math.min(COLS - this.held.w, c))
    this.held.r = Math.max(0, Math.min(ROWS - this.held.h, r))
  }
  /** Puts the held piece down (`place`), or sends it back where it came from. False when it does not fit. */
  drop(place: boolean) {
    const p = this.held
    if (!p) return false
    if (place && !this.clear(p.c, p.r, p.w, p.h)) return false
    if (!place && !p.from) {
      this.held = null
      this.undo.pop()
      return true
    }
    const x = place ? p.c : p.from!.c,
      y = place ? p.r : p.from!.r
    if (!p.from) this.take(p.k)
    if (p.k === 'coop' || D[p.k].big)
      this.st.bl.push(
        p.from?.b
          ? Object.assign(p.from.b, { c: x, r: y })
          : { k: p.k, c: x, r: y, z: [p.w, p.h], d: 0, done: 1 },
      )
    else this.st.t[key(x, y)] = { o: p.k }
    this.held = null
    if (!place) this.undo.pop()
    return true
  }

  // ------------------------------------------------------------------ time
  /** Today goals finished this farm day, 0 to 3: each is one more full can in the well. Answers how many are new. */
  setGoals(n: number) {
    n = Math.min(3, n | 0)
    const d = n - (this.st.goals || 0)
    if (d <= 0) return 0
    this.st.goals = n
    if (this.st.wellok) this.st.well += this.cap() * d
    return d
  }
  /** One dawn. Watered crops grow one night, dry ones wait, the box is sold, buildings and eggs move on. */
  turn() {
    const { st } = this,
      sale = st.box
    for (const t of Object.values(st.t)) {
      const p = t.p
      if (p) {
        const c = C[p.id]
        if (t.w && p.g < c.n) {
          if (!this.rests(p)) p.g++
          st.cnt.night = 1
        }
        if (c.giant && p.g === c.n && p.big == null) p.big = this.rnd() < 0.1
      }
      t.w = 0
    }
    st.box = {}
    const was = this.sea()
    st.day++
    st.fd++
    st.goals = 0
    for (const b of st.bl)
      if (!b.done && ++b.d >= DAYS_TO_BUILD) {
        b.done = 1
        st.built = b.k
      }
    for (const h of st.hens) if (st.fed[h.id]) st.eggs[h.id] = 1
    st.fed = {}
    st.en = this.maxEnergy()
    // what is gone is not new again when the morning's seeds come
    for (const id of Object.keys(st.news)) {
      const n = this.newOf(...(id.split(':') as [string, string]))
      if (n) st.news[id] = n
      else delete st.news[id]
    }
    if (st.wellok) st.well = this.cap()
    if ((st.seeds.mixed || 0) < MIXN) st.seeds.mixed = MIXN
    if (this.sea() !== was) this.turnSeason()
    if (total(sale)) {
      const box = st.report?.box ?? {}
      Object.entries(sale).forEach(([k, n]) => add(box, k, n))
      st.report = { box, sum: worth(box) }
    }
  }
  /** Nothing is lost: ripe crops go to the bag, unripe ones come back as seed, trees stay. */
  private turnSeason() {
    const { st } = this,
      got: Count = {},
      back: Count = {}
    for (const t of Object.values(st.t)) {
      const p = t.p
      if (!p || C[p.id].s.includes(this.sea())) continue
      const c = C[p.id]
      if (p.g >= c.n) {
        add(got, p.id, c.giant && p.big ? 2 : 1)
        p.k = 1
        if (c.tree) p.g = c.n - c.re!
      } else if (!c.tree && !p.picks) add(back, p.mx ? 'mixed' : p.id)
      if (!c.tree) delete t.p
    }
    Object.entries(got).forEach(([k, n]) => this.got('crop', k, n))
    Object.entries(back).forEach(([k, n]) => add(st.seeds, k, n))
    st.turned = { i: this.sea(), got: total(got), back: total(back) }
  }
  /** Settles every dawn up to farm day `fd` but the last, which the screen plays (call `turn` in the middle of the night). */
  settle(fd: number) {
    const n = fd - this.st.fd
    if (n <= 0) return false
    const far = Math.max(0, n - 400)
    this.st.day += far
    this.st.fd += far
    for (let i = 1; i < n - far; i++) this.turn()
    return true
  }
}
