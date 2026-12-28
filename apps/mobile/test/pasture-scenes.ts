/**
 * The 40 named states of the design (lab-source/scenes.js), the closet, gifts landing, the clothes shop and a night, for checking a slot beside its reference picture.
 * For tests: no file of the app may import from this folder (scripts/check-release-ways.mjs). No server, nothing saved. `make` shapes the farm, `go` opens the screen.
 */
import { DAWN, fresh, PA, type Clothes, type Gift, type State } from '@biblemates/pasture'
import {
  camera,
  openCloset,
  openFarm,
  run,
  setUi,
  travel,
  type ShopKey,
} from '../src/components/pasture/store'

type Make = (st: State) => void
type Scene = {
  h: number
  make?: Make
  cam?: number
  go?: () => void
  gifts?: Gift[]
  clothes?: Clothes
}
const { C } = PA

/** A farm past the guide, in chapter `ch`, on farm day `day`. */
const past =
  (ch = 2, day = 3): Make =>
  (st) => {
    Object.assign(st, {
      intro: 1,
      barn: 1,
      wellok: 1,
      g: 99,
      ch,
      day,
      coins: 640,
      earned: [0, 0, 300, 2500, 9000, 21000][ch],
      well: 8,
      water: 6,
      en: 100,
      own: { axe: 1, pick: 1, hoe: 1, seed: 1, water: 1, build: 1 },
      mat: { wood: 85, stone: 42 },
      seeds: { wheat: 12, carrot: 5, radish: 3, mixed: 4 },
      bag: { wheat: 9, carrot: 4 },
      seen: { barn: 1, smith: 1, bakery: 1, market: 1, carp: 1, tailor: 1 },
    })
    for (let r = 3; r < 9; r++) for (let c = 66; c < 77; c++) delete st.t[`${c},${r}`]
  }
/** A bed of crops beside the house. g: how grown, 0 to 1. */
const bed =
  (ids: string[], g: number): Make =>
  (st) =>
    ids.forEach((id, i) => {
      for (let c = 67; c < 75; c++)
        st.t[`${c},${4 + i}`] = {
          s: 1,
          w: 0,
          p: { id, g: Math.floor(C[id].n * g), picks: 0 },
        }
    })
const all =
  (...f: Make[]): Make =>
  (st) =>
    f.forEach((x) => x(st))
const hens: Make = (st) => {
  st.bl = [{ k: 'coop', c: 60, r: 5, d: 3, done: 1 }]
  for (let r = 4; r < 9; r++) for (let c = 59; c < 65; c++) delete st.t[`${c},${r}`]
  st.hens = [
    { id: 1, c: 'white', n: 'Dot' },
    { id: 2, c: 'ginger', n: 'Ginger' },
    { id: 3, c: 'brown', n: 'Maple' },
  ]
  st.hid = 3
  st.fed = { 3: 1 }
  st.eggs = { 1: 1, 2: 1 }
}
const town: Make = (st) => void (st.place = 'town')
const inTown = { h: 11, cam: 60 }
const ch2 = all(past(2), bed(['wheat', 'carrot', 'radish'], 1))
const grow = all(past(2), bed(['wheat', 'carrot', 'lettuce'], 0.5))
const hold = (tool: State['tool']) => () => void run((f) => void (f.st.tool = tool))
const shop = (k: ShopKey, seed?: string) => () => setUi({ sheet: { k: 'shop', shop: k, seed } })
const talk = (who: string) => () => {
  const [line, verse, ref] = PA.FOLK.find((f: { n: string }) => f.n === who).t[0]
  setUi({ scene: { k: 'talk', who, line, verse, ref } })
}

export const SCENES: Record<string, Scene> = {
  'guide-01-story': { h: 10 },
  'guide-02-ruined-farm': { h: 10, make: (st) => void ((st.intro = 1), (st.own.axe = 1)) },
  'guide-03-plant': {
    h: 10,
    make: (st) => {
      past(1, 1)(st)
      Object.assign(st, {
        g: 4,
        wellok: 0,
        coins: 20,
        earned: 0,
        mat: { wood: 10, stone: 10 },
        seeds: { wheat: 6 },
        bag: {},
        own: { axe: 1, pick: 1, hoe: 1, seed: 1 },
      })
      st.cnt.dig = 6
      for (let c = 69; c < 72; c++) for (const r of [4, 5]) st.t[`${c},${r}`] = { s: 1, w: 0 }
    },
  },
  'guide-04-rebuild-sheet': {
    h: 10,
    make: (st) => {
      st.intro = 1
      st.g = 2
      st.own = { axe: 1, pick: 1 }
      st.mat = { wood: 60, stone: 30 }
    },
    go: () => setUi({ sheet: { k: 'rebuild', what: 'barn' } }),
  },
  'farm-day': { h: 11, make: ch2 },
  'farm-dawn': { h: 6.3, make: ch2 },
  'farm-gold': { h: 18.3, make: ch2 },
  'farm-evening': { h: 20.8, make: ch2 },
  'farm-late': { h: 23.5, make: ch2 },
  'farm-summer': { h: 11, make: all(past(3, 17), bed(['tomato', 'melon', 'sunflower'], 1)) },
  'farm-autumn': { h: 11, make: all(past(3, 31), bed(['pumpkin', 'grapes', 'corn'], 1)) },
  'farm-winter': { h: 11, make: all(past(3, 45), bed(['kale', 'leek', 'parsnip'], 1)) },
  'tools-menu': { h: 11, make: grow, go: () => setUi({ rail: true }) },
  'tool-seeds': { h: 11, make: all(grow, (st) => void (st.sel = 'mixed')), go: hold('seed') },
  'tool-water': { h: 11, make: grow, go: hold('water') },
  'eat-sheet': {
    h: 11,
    make: all(ch2, (st) => void ((st.en = 18), (st.bread = 2))),
    go: () => setUi({ sheet: { k: 'eat' } }),
  },
  bag: { h: 11, make: ch2, go: () => setUi({ sheet: { k: 'bag' } }) },
  'market-box': {
    h: 11,
    make: all(ch2, (st) => void (st.box = { radish: 6 })),
    go: () => setUi({ sheet: { k: 'box' } }),
  },
  'ride-to-town': { h: 11, make: ch2, go: () => travel('town') },
  'ride-home-night': { h: 21, make: all(ch2, town), cam: 60, go: () => travel('farm') },
  'town-day': { ...inTown, make: all(past(4), town) },
  'town-closed': { ...inTown, h: 23, make: all(past(4), town) },
  'shop-seeds': { ...inTown, make: all(past(2), town), go: shop('barn') },
  'seed-detail': { ...inTown, make: all(past(2), town), go: shop('barn', 'carrot') },
  'shop-tools': { ...inTown, make: all(past(2), town), go: shop('smith') },
  'shop-bakery': { ...inTown, make: all(past(2), town), go: shop('bakery') },
  'shop-market': { ...inTown, make: all(past(2), town), go: shop('market') },
  'shop-noa-coop': {
    ...inTown,
    make: all(past(2), town, (st) => void (st.coins = 2000)),
    go: shop('carp'),
  },
  'shop-noa-hens': { ...inTown, make: all(past(2), hens, town), go: shop('carp') },
  'shop-clothes': { ...inTown, make: all(past(2), town), go: shop('tailor') },
  'shop-clothes-night': { ...inTown, h: 21, make: all(past(5), town), go: shop('tailor') },
  'shop-clothes-gift': {
    ...inTown,
    make: all(past(1), town),
    go: shop('tailor'),
    clothes: { have: ['wool:cream'], free: true },
  },
  'our-story': { h: 11, make: ch2, go: shop('story') },
  'talk-sheep': { h: 11, make: ch2, go: talk('Clover') },
  'talk-barnaby': { h: 11, make: ch2, go: talk('Barnaby') },
  'home-inside': { h: 11, make: past(2), go: () => setUi({ room: 'house' }) },
  'home-inside-night': { h: 21, make: past(2), go: () => setUi({ room: 'house' }) },
  closet: { h: 11, make: past(2), go: () => void openCloset() },
  gifts: {
    h: 11,
    make: ch2,
    gifts: [
      { id: 'old-seeds', from: 'old', c: { mixed: 12 } },
      { id: 'session:2026-12-23:q1', from: 'session', c: { mixed: 1 } },
      { id: 'crate:2026-12-23:1', from: 'quest', c: { mixed: 2 } },
      { id: 'crate:2026-12-23:2', from: 'quest', c: { good: 1 } },
      { id: 'weekly:2026-12-20:read-word', from: 'weekly', c: { rich: 5 } },
      { id: 'weekly:2026-12-20:pray', from: 'weekly', c: { rich: 5 } },
      { id: 'weekly:2026-12-20:circle-fire', from: 'weekly', c: { rich: 5 } },
      { id: 'weekly:2026-12-20:all', from: 'weekly', c: { tree: 1 } },
      { id: 'season:s:1', from: 'season', c: { coins: 20 } },
      { id: 'season:s:5', from: 'season', c: { starlantern: 1 } },
    ],
  },
  'coop-inside': { h: 11, make: all(past(2), hens), go: () => setUi({ room: 'coop' }) },
  'place-coop': { h: 11, make: all(past(2), (st) => void ((st.plan = 'coop'), (st.coins = 2000))) },
  'build-mode': {
    h: 11,
    make: all(past(3), hens, (st) => {
      st.decor = {
        path: 12,
        fence: 10,
        lantern: 3,
        flowers: 4,
        bench: 1,
        starlantern: 1,
        manger: 1,
      }
      for (let c = 66; c < 73; c++) st.t[`${c},6`] = { o: 'path' }
      for (let c = 66; c < 73; c++) st.t[`${c},4`] = { o: 'fence' }
    }),
    go: () => setUi({ build: { mode: 'place', k: 'fence', cat: PA.D.fence.cat ?? 0 } }),
  },
  'season-pieces': {
    h: 21,
    make: all(past(3), (st) => {
      st.t['70,5'] = { o: 'lantern' }
      st.t['72,5'] = { o: 'starlantern' }
      st.t['74,5'] = { o: 'manger' }
      st.t['76,5'] = { o: 'hay' }
    }),
  },
  // seen at 9 PM yesterday, with a full box
  night: {
    h: 21,
    make: all(ch2, (st) => {
      Object.assign(st, { fd: st.fd - 1, saw: (st.fd - 1) * 24 + 21, box: { wheat: 6 } })
    }),
  },
  'good-morning': {
    h: 7,
    make: all(past(2), (st) => {
      const box = { wheat: 9, carrot: 6, radish: 4 }
      st.report = { box, sum: Object.entries(box).reduce((s, [k, n]) => s + n * C[k].sell, 0) }
    }),
  },
  'chapter-complete': { h: 9, make: past(2), go: () => setUi({ scene: { k: 'chapter', n: 3 } }) },
  'season-card': {
    h: 7,
    make: all(past(2, 15), (st) => void (st.turned = { i: 1, got: 6, back: 3 })),
  },
}

const NOON = Date.UTC(2026, 11, 23)
/** Opens scene `name`, at its own hour or another. False if there is none. */
export function openScene(name: string, h = SCENES[name]?.h): boolean {
  const s = SCENES[name]
  if (!s) return false
  const now = NOON + h * 3600e3
  const state = fresh(Math.floor((now / 1000 - DAWN * 3600) / 86400))
  s.make?.(state)
  openFarm({
    state,
    clock: {
      now,
      offset: 0,
      goals: 0,
      at: Date.now(),
      gifts: s.gifts,
      clothes: s.clothes ?? { have: ['wool:cream', 'neck:bandana'], free: false },
    },
  })
  if (s.cam !== undefined) camera.x.value = s.cam
  s.go?.()
  return true
}
