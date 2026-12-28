/**
 * The pasture's contract. Everything a slot needs, and the only place where state lives. Later cards fill slots, not this file.
 *
 * NUMBERS  `useStage()` (stage.ts): design px, 299 wide. Multiply by `u` in React Native views. Inside the canvas it is done.
 * FARM     `farm()` the one Farm (rules: @biblemates/pasture). Change it only inside `run`.
 *          `useFarm()` the farm, drawn again after every action. `useFarm(f => f.st.coins)` only when that value changes;
 *          pick plain values, the farm's objects are changed in place.
 *          `run(f => f.act(c, r))` does it, plays its `fx`, shows its `say`, ticks, saves.
 *          `onFx(play)` world/Effects listens here.
 * TIME     Server clock and home time zone only: `hour()` 0 to 24, `phase()`, `farmDay()`, `toDawn()`, `isNight()`, `shut()`.
 *          `ui.phase`, `ui.shut` and `ui.dim` redraw React when they turn. `lookOut()` sets them, and the sky, to now.
 * SCREEN   `useUi(u => u.sheet)` reads, `setUi({ sheet: { k: 'box' } })` opens, `ui()` peeks.
 *          place    where the player is               line    the one message, drawn by Hud
 *          sheet    box bag eat rebuild shop closet    rail    the tool menu is open
 *          room     house coop (a sheet may cover it)  locked  a talk or a milestone owns every touch
 *          scene    a story, talk, chapter, night…     build   placing, moving, putting away, or the coop
 *          ride     the cart is on its way to `to`     bar     the tab bar shows
 *          cart     Barnaby is on the screen with his cart: overnight, or on a ride until its circle has closed
 *          way      the player is being taken to the closet, which owns every touch until it is open (`visitCloset`)
 *          `close('sheet' | 'room' | 'build')` and `endScene()` when done: they also open whatever has been waiting (a dawn,
 *          a chapter, the sale), and so does `lock(false)`. Close nothing any other way.
 *          `busy()` anything but the plain farm has the screen: the rest of the app waits with its own (hooks/use-moments.ts).
 *          `say(text, ms)`, `lock(on)`, `travel(to)` starts a ride, `arrive(to)` when the cart is there.
 * ON THE UI THREAD (shared values, design px or ms; never copy them into React state)
 *          `camera.x`, `camera.y` the world is moved by minus these. `glide(x)` moves the view.
 *          `light` the hour the sky shows: the real one, except while Night moves it.
 *          `clock` ms, the one clock every clip and loop hangs on. It stands still with reduced motion and off the tab.
 * TOUCH    `onTap(z, (x, y) => boolean)` world px; the highest z that answers true wins. Animals 30, buildings 20, field 10.
 *          input.ts calls `tapAt(x, y)`.
 * PLACES   `mark('tool', box)` a Hud part says where it is (design px), `spot('tool')` reads it: guide arrows, flying items.
 *
 * SLOTS    One file each, props final. World slots are Skia: they get `stage` as a prop (no React context in a canvas), and
 *          everything they return is a <Group zIndex={Z…}> (stage.ts), so houses, crops and sheep overlap by row.
 *          world/Ground (Sky behind, Ground, Light in front) · world/Field · world/Animals · world/Effects
 *          story/guide GuideLayer · build/BuildMode BuildLayer · night/Night NightLayer
 *          Views: Hud, input, sheets/{Box,Bag,Eat,Rebuild}Sheet, shops/ShopSheet, story/{TalkCard,StoryScene,guide},
 *          rooms/{House,Coop}Room, build/BuildMode, ride/CartRide, night/{Night,GoodMorning}
 * ART      art.ts: `drawing(svg)`, `still(svg)`, `clip(key)`, `bake(svg, px)`.
 *          Parts: ArtImage (still icon in a view), ArtView (one clip, its own canvas), Sheet, BigButton, Coin; ui/OutlinedTitle.
 * GIFTS    `giftsReady()` rewards from the rest of the app wait and nothing else has the screen; `landGifts()` puts the next
 *          kind into the bag and says so. Drawn by hud/Gifts.
 * CLOTHES  `farm().clothes` what Tabitha has sold (null: no shop here), `useUi(canRide)` can the closet take the player to her,
 *          `giftWaits()` and `tellOfGift()` Barnaby's one word about her present.
 * NIGHT    `dawn()` settles missed days and opens the night. Night sweeps `light` along `sweep()`, from the hour the player last
 *          saw to now, calls `run(f => f.turn())` at the dawn on the way, then `endScene()`.
 * CHECKS   Development builds: /pasture?scene=<name> (scenes.ts), ?scene=art for the art kit, and dev/Panel.tsx, which plays
 *          on `testFarm(time)`: a copy of the farm with a clock of its own. The real one waits untouched until `endTest()`.
 */
import { useSyncExternalStore } from 'react'
import { Easing, makeMutable, ReduceMotion, withTiming } from 'react-native-reanimated'
import {
  type Clothes,
  DAWN,
  Farm,
  type Fx,
  type Gift,
  giftLine,
  knowsGift,
  type Pack,
  type PastureSave,
  type Result,
  type State,
  sumPacks,
  type Tool,
} from '@biblemates/pasture'
import { haptic } from '../ui/haptics'
import { camRange, camStart, GUIDE_TOWN, HOUSE_DOOR } from './stage'

export type Place = 'farm' | 'town'
export type Phase = 'late' | 'dawn' | 'day' | 'gold' | 'eve'
/** How dark it is indoors. */
export type Dim = 'day' | 'dusk' | 'night'
export type ShopKey = 'barn' | 'smith' | 'bakery' | 'market' | 'carp' | 'tailor' | 'story'
export type SheetState =
  | { k: 'box' }
  | { k: 'bag'; tab?: number }
  | { k: 'eat' }
  | { k: 'rebuild'; what: 'barn' | 'well' }
  | { k: 'shop'; shop: ShopKey; seed?: string }
  | { k: 'closet' }
/** One card of a story. No `art`: Barnaby speaks. `ref` makes it a verse. `gifts`: the row under the words, drawings then text. */
export type Beat = {
  t: string
  name?: string
  art?: string
  clip?: string
  ref?: string
  go?: string
  happy?: boolean
  gifts?: { art: string[]; text?: string }
}
export type SceneState =
  | { k: 'intro' }
  | { k: 'chapter'; n: number }
  | { k: 'season' }
  | { k: 'built' }
  | { k: 'story'; beats: Beat[]; done?: () => void }
  | {
      k: 'talk'
      who: string
      line: string
      verse: string
      ref: string
      role?: string
      /** A hen: her own name and color. */
      name?: string
      color?: string
    }
  | { k: 'night' }
  | { k: 'morning'; paid?: boolean }
export type BuildState = { mode: 'place' | 'move' | 'away' | 'coop'; k: string | null; cat: number }
export type Ui = {
  place: Place
  sheet: SheetState | null
  room: 'house' | 'coop' | null
  scene: SceneState | null
  /** `ms`: a shorter ride than usual. */
  ride: { to: Place; ms?: number } | null
  build: BuildState | null
  rail: boolean
  line: { id: number; text: string } | null
  locked: boolean
  /** On the way to the closet: riding home, moving to the house, in the room, at the open wardrobe. */
  way: 'ride' | 'farm' | 'room' | 'wardrobe' | null
  phase: Phase
  shut: boolean
  dim: Dim
  bar: boolean
  cart: boolean
  /** Which test farm this is; 0 for the player's own. */
  test: number
}
export type Clock = {
  now: number
  offset: number
  goals: number
  at: number
  gifts?: Gift[]
  clothes?: Clothes
}
export type SpotName = 'tool' | 'coins' | 'day' | 'chapter' | 'energy' | 'travel'
export type Box = { x: number; y: number; w: number; h: number }

const START: Ui = {
  place: 'farm',
  sheet: null,
  room: null,
  scene: null,
  ride: null,
  build: null,
  rail: false,
  line: null,
  locked: false,
  way: null,
  phase: 'day',
  shut: false,
  dim: 'day',
  bar: true,
  cart: false,
  test: 0,
}
const SAVE_MS = 500
/** The way to the closet, step by step: about 2 seconds from the farm, with the sheet's own rise. */
export const WAY_MS = { ride: 1200, farm: 700, room: 600, wardrobe: 350 }
/** The cart ends the ride itself. If it has not by now, the way ends there. */
export const WAY_LIMIT_MS = 6000
/** Without a last look, the night begins this long before its dawn: at 8:18 PM. */
const EVENING = 9.7
/** The longest sweep shows a week, or the days would flicker. */
const WEEK = 168
/** `g` once the guided first days are over. */
const GUIDE_DONE = 99

/** `saw`: when the player last looked at the farm, in hours since 1970 at home. Saved with the farm, which keeps fields it does not know. */
type Seen = State & { saw?: number }
type Opening = {
  state?: Partial<State> | null
  clock: Clock
  save?: (save: PastureSave) => void
  /** Keeps the farm on this phone only. */
  keep?: (state: string) => void
  again?: boolean
}

let current = new Farm(0)
let state: Ui = START
let version = 0
let at: Clock = { now: 0, offset: 0, goals: 0, at: 0 }
let goalsDay = 0
let sink: ((save: PastureSave) => void) | null = null
let keep: ((state: string) => void) | null = null
let saving: ReturnType<typeof setTimeout> | undefined
let quiet: ReturnType<typeof setTimeout> | undefined
let lines = 0
/** How to open the real farm again, while a test farm is on. */
let real: Opening | null = null
let tests = 0
const listeners = new Set<() => void>()
const players = new Set<(fx: Fx[]) => void>()
const taps = new Set<{ z: number; hit: (x: number, y: number) => boolean }>()
const spots: Partial<Record<SpotName, Box>> = {}

export const camera = { x: makeMutable(camStart('farm')), y: makeMutable(0) }
export const light = makeMutable(12)
export const clock = makeMutable(0)

// ------------------------------------------------------------------ farm
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const tell = () => listeners.forEach((l) => l())
const changed = () => {
  version++
  state = { ...state, bar: barShows() }
  tell()
}

export const farm = () => current
export function useFarm(): Farm
export function useFarm<T extends string | number | boolean | null | undefined>(
  pick: (f: Farm) => T,
): T
export function useFarm<T>(pick?: (f: Farm) => T) {
  const got = useSyncExternalStore<unknown>(subscribe, () => (pick ? pick(current) : version))
  return pick ? got : current
}

export function run(act: (f: Farm) => Result | boolean | number | void): Result {
  const paid = current.events.length
  const out = act(current)
  const res: Result = typeof out === 'object' ? out : { ok: out !== false, fx: [] }
  if (current.events.length > paid) haptic.success()
  else if (res.ok && res.fx.length) haptic.tick()
  else if (!res.ok && res.say && res.say !== state.line?.text) haptic.warning()
  if (res.fx.length) players.forEach((play) => play(res.fx))
  if (res.say) say(res.say)
  changed()
  save(current.events.length > 0)
  return res
}
export const onFx = (play: (fx: Fx[]) => void) => {
  players.add(play)
  return () => {
    players.delete(play)
  }
}

/** Coins go out at once, everything else in a moment. */
function save(now: boolean) {
  clearTimeout(saving)
  if (now) flush()
  else saving = setTimeout(flush, SAVE_MS)
}
/** Hands over what is not saved yet: on leaving the tab or the app. */
export function flush() {
  // a piece picked up to be moved is nowhere in the state: saved now, it would be lost if the app died
  if (current.held?.from) return
  if (saving === undefined && !current.events.length) return
  clearTimeout(saving)
  saving = undefined
  const ev = current.events
  current.events = []
  sink?.({ state: JSON.stringify(current.st), ev })
}

/**
 * On leaving the tab or the app, once everything played is handed over: what was seen last stays on this phone, and goes up
 * with the next save. Never a save of its own: a look must not outrun what another phone has played and not sent yet.
 */
export function leave() {
  saw()
  if (current.st.intro && !current.held?.from) keep?.(JSON.stringify(current.st))
}

// ------------------------------------------------------------------ time
/** Before the first farm is open there is only the phone's own clock. */
const seconds = () =>
  at.now
    ? (at.now + Date.now() - at.at) / 1000 + at.offset
    : Date.now() / 1000 - new Date().getTimezoneOffset() * 60
/** Hours since 1970 at home. */
export const time = () => seconds() / 3600
export const hour = () => (((seconds() / 3600) % 24) + 24) % 24
export const farmDay = () => Math.floor((seconds() - DAWN * 3600) / 86400)
export const phase = (h = hour()): Phase =>
  h < 4.9 || h >= 22 ? 'late' : h < 7.6 ? 'dawn' : h < 17.3 ? 'day' : h < 19.4 ? 'gold' : 'eve'
export const isNight = (h = hour()) => h >= 20 || h < 5.5
export const dim = (h = hour()): Dim => (isNight(h) ? 'night' : h >= 18.5 || h < 7 ? 'dusk' : 'day')
/** Shops: 6 AM to 10 PM. */
export const shut = (h = hour()) => h >= 22 || h < DAWN
export function toDawn() {
  const d = (DAWN - hour() + 24) % 24 || 24,
    h = Math.floor(d),
    m = Math.floor((d - h) * 60)
  return h ? `${h}h ${m}m` : `${m}m`
}

/** Every answer of the server lands here: its clock, and how many Today goals are done. */
export function setClock(next: Clock) {
  if (real) return void (real = { ...real, clock: next })
  hear(next)
  goalsDay = farmDay()
  tick()
  changed() // new gifts and clothes, although nothing else moved
}
function hear(next: Clock) {
  at = { ...next, gifts: next.gifts?.filter(knowsGift) }
  current.clothes = next.clothes ?? null
}
/** Every 15 seconds and after every answer: light, opening hours, and the dawn if one has passed. */
export function tick() {
  if (!dawn()) goals()
  lookOut()
  saw()
}
/** A dawn has passed and its night has not played: until then the sky stays as the player last saw it. */
const due = () => !!at.now && current.st.fd < farmDay()
/** The sky, the tab bar and the doors as they are now. The farm itself does not move. */
export function lookOut() {
  if (state.scene?.k !== 'night') light.value = due() ? sweep().from % 24 : hour()
  setUi({ phase: phase(), shut: shut(), dim: dim() })
}
/** Notes the hour on the screen. */
function saw() {
  if (at.now && !due() && state.scene?.k !== 'night') (current.st as Seen).saw = time()
}
/** The way of the night, in hours since 1970: from what the player last saw, past the dawn it plays, to now. */
export function sweep() {
  const to = time(),
    dawn = farmDay() * 24 + DAWN,
    last = (current.st as Seen).saw ?? to
  let from = last < to ? last : dawn - EVENING
  if (to - from > WEEK) from += 24 * Math.ceil((to - from - WEEK) / 24)
  return { from, dawn, to }
}
/** Goals belong to one farm day: they wait until the night before it has played. */
function goals() {
  if (goalsDay !== current.st.fd || state.scene) return
  const n = current.setGoals(at.goals)
  if (!n) return
  if (current.st.wellok && !state.locked)
    say(
      `The well rose by ${n > 1 ? `${n} full cans` : 'one full can'}. Thank you for today’s ${n > 1 ? 'goals' : 'goal'}.`,
      4200,
    )
  changed()
  save(false)
}

/** Gifts wait for the guided first days to end, and for whatever has the screen, the message included. */
export const giftsReady = () =>
  !!at.gifts?.length && free() && !state.line && !!current.st.intro && current.st.g >= GUIDE_DONE
/** The oldest gift and all from the same place go into the bag. Answers what to show, or null when none can land now. */
export function landGifts(): Pack[] | null {
  if (!giftsReady()) return null
  const all = at.gifts!,
    from = all[0].from,
    now = all.filter((g) => g.from === from)
  at = { ...at, gifts: all.filter((g) => g.from !== from) } // first, so nothing can land twice
  let packs: Pack[] = []
  run((f) => {
    packs = sumPacks(now.flatMap((g) => f.gift(g)))
  })
  const coins = now.reduce((n, g) => n + (g.c.coins ?? 0), 0)
  say(giftLine(from, packs, coins, current.st.day), 4600)
  return packs
}

/** Tabitha's present is unclaimed after the guided first days, and Barnaby has not said so. He waits for a free screen. */
export const giftWaits = () =>
  !!current.clothes?.free &&
  !current.st.cnt.tabitha &&
  free() &&
  !state.line &&
  !!current.st.intro &&
  current.st.g >= GUIDE_DONE
export function tellOfGift() {
  if (!giftWaits()) return
  run((f) => void (f.st.cnt.tabitha = 1))
  say('Barnaby: “Tabitha sews clothes in town now. She has a gift waiting for you.”', 5600)
}

/** What the other tabs say about the farm. */
export const farmNow = () => ({
  mixed: (current.st.seeds.mixed ?? 0) + (at.gifts ?? []).reduce((n, g) => n + (g.c.mixed ?? 0), 0),
  farm: { day: current.st.day, fd: current.st.fd, ch: current.st.ch },
})

// ------------------------------------------------------------------ screen
export const ui = () => state
export const useUi = <T>(pick: (u: Ui) => T): T =>
  useSyncExternalStore(subscribe, () => pick(state))
export function setUi(next: Partial<Omit<Ui, 'bar'>>) {
  // the closet saves the player's real look
  if (real && next.sheet?.k === 'closet') return say('The closet stays shut on the test farm.')
  if (Object.entries(next).every(([k, v]) => state[k as keyof Ui] === v)) return
  state = { ...state, ...next }
  state = { ...state, bar: barShows() }
  tell()
}
const free = (but?: Ui['room']) =>
  !state.sheet &&
  (!state.room || state.room === but) &&
  !state.scene &&
  !state.ride &&
  !state.build &&
  !state.locked
export const busy = () => !free()
/** Hidden while a tool is held, or anything covers the world, or the player put it away. */
const barShows = () =>
  free() && !!current.st.nav && (current.st.tool === 'hand' || state.place === 'town')

export function say(text: string, ms = 3400) {
  clearTimeout(quiet)
  setUi({ line: { id: ++lines, text } })
  quiet = setTimeout(() => setUi({ line: null }), ms)
}
export function lock(on: boolean) {
  setUi(on ? { locked: true, line: null, rail: false } : { locked: false })
  if (!on) look()
}
export function glide(x: number, ms = 900) {
  const [min, max] = camRange(state.place)
  camera.x.value = withTiming(Math.max(min, Math.min(max, x)), {
    duration: ms,
    easing: Easing.out(Easing.cubic),
    reduceMotion: ReduceMotion.System,
  })
}

/** Plays a dawn that has passed: all but the last are settled here, the night plays that one. */
export function dawn(): boolean {
  if (!free() || current.st.pend || !current.settle(farmDay())) return false
  if (!current.st.intro) {
    run((f) => f.turn())
    return false
  }
  if (state.place === 'town') stand('farm')
  current.st.tool = 'hand' as Tool
  setUi({ scene: { k: 'night' }, rail: false, line: null })
  return true
}
/** Opens the one thing that has waited longest, if nothing is open. `after`: what just closed, never shown twice in a row. */
export function look(after?: SceneState | 'build') {
  if (!free()) {
    if (wish && free('house')) toCloset() // the player stands in the house already
    return
  }
  const { st } = current
  const again = (scene: SceneState) =>
    typeof after === 'object' &&
    after.k === scene.k &&
    !(after.k === 'chapter' && scene.k === 'chapter' && after.n !== scene.n) // one chapter may follow another
  const open = (scene: SceneState) => !again(scene) && (setUi({ scene, line: null }), true)
  if (!st.intro) return void open({ k: 'intro' })
  if (current.reachChapter()) save(false)
  if (st.pend && open({ k: 'chapter', n: st.pend })) return
  if (dawn()) return
  if (st.report && open({ k: 'morning' })) return
  if (st.turned && open({ k: 'season' })) return
  if (st.built && open({ k: 'built' })) return
  if (st.plan && state.place === 'farm' && after !== 'build')
    return setUi({ build: { mode: 'coop', k: 'coop', cat: 0 } })
  if (wish) return toCloset()
  goals()
}
/** The player's house with the closet open, at once. False, and nothing touched, when something else has the screen. */
export function openCloset(): boolean {
  if (state.sheet?.k === 'closet') return true
  if (!free('house') || state.place !== 'farm' || !current.st.barn) return false
  setUi({ room: 'house', sheet: { k: 'closet' } })
  return true
}

// ------------------------------------------------------------------ the way to the closet
/** Asked for: it goes as soon as nothing else has the screen or waits for it. */
let wish = false
/** Reduced motion: no ride, no moving view. */
let calm = false
let step: ReturnType<typeof setTimeout> | undefined

/** Can the player be taken to the closet at home? Not to a ruin, before the first story, or while building. */
export const hasCloset = () => !real && !!current.st.intro && !!current.st.barn && !state.build
/** Takes the player to the closet from wherever they are. A dawn, a story or a chapter that is due plays first. */
export function visitCloset(still = false) {
  if (!hasCloset() || state.way || state.sheet?.k === 'closet') return
  calm = still
  const inside = state.room === 'house'
  setUi({ sheet: null, room: null })
  look() // what is due plays first, also for a player in the house
  if (inside && free()) setUi({ room: 'house' })
  wish = true
  look()
}
function toCloset() {
  wish = false
  if (state.room === 'house') return openWardrobe(calm)
  if (state.place === 'town') {
    if (!calm) return go('ride', { ride: { to: 'farm', ms: WAY_MS.ride } }) // `arrive` goes on
    run(() => stand('farm'))
  }
  toHouse()
}
function toHouse() {
  if (calm) return go('room', { room: 'house' }, () => openWardrobe(true))
  glide(HOUSE_DOOR - 150, WAY_MS.farm)
  go('farm', {}, () => go('room', { room: 'house' }, () => openWardrobe(false)))
}
/** The last two steps, also for a tap on the wardrobe: its doors open, and the closet slides up. */
export function openWardrobe(still: boolean) {
  if (state.way === 'wardrobe') return
  const open = () => {
    clearTimeout(step)
    setUi({ room: 'house', sheet: { k: 'closet' }, way: null, locked: false })
  }
  // on the test farm the closet stays shut, and says so
  if (still || real) open()
  else go('wardrobe', {}, open)
}
function go(way: NonNullable<Ui['way']>, more: Parameters<typeof setUi>[0], next?: () => void) {
  setUi({ ...more, way, locked: true, line: null, rail: false })
  clearTimeout(step)
  // only a ride can hang: a limit on the whole way left slow phones in the room, with the closet shut
  step = next ? setTimeout(next, WAY_MS[way]) : setTimeout(stopCloset, WAY_LIMIT_MS)
}
/** Lets go of the player wherever the way has come to, and forgets one that has not begun. */
export function stopCloset() {
  wish = false
  if (!state.way) return
  clearTimeout(step)
  const { ride } = state
  setUi({ way: null, locked: false })
  if (ride) arrive(ride.to)
}

/** From the open closet: can the cart take the player to Tabitha now, and is her door open? */
export const canRide = () =>
  state.sheet?.k === 'closet' &&
  !!current.clothes &&
  current.st.g >= GUIDE_TOWN &&
  !state.shut &&
  !state.ride &&
  !state.scene
export function close(what: 'sheet' | 'room' | 'build') {
  if (!state[what]) return
  setUi({ [what]: null })
  look(what === 'build' ? what : undefined)
}
export function endScene() {
  const was = state.scene
  if (!was) return
  setUi({ scene: null })
  if (was.k === 'night') {
    light.value = hour()
    saw()
  }
  if (was.k === 'story') was.done?.()
  look(was)
}

/** Puts the player there, with the view where that place begins. */
function stand(place: Place) {
  current.st.place = place
  current.st.tool = 'hand' as Tool
  camera.x.value = camStart(place)
  setUi({ place, rail: false })
}
export function travel(to: Place) {
  if (!free() || to === state.place) return
  if (current.st.g < GUIDE_TOWN)
    return say('The road is quiet for now. There is work to do here first.')
  setUi({ ride: { to }, rail: false, line: null })
}
export function arrive(to: Place) {
  run((f) => {
    stand(to)
    if (to === 'town') f.st.cnt.town = 1
  })
  setUi({ ride: null })
  tick() // the ride may have crossed closing time or dusk
  if (state.way === 'ride') return toHouse()
  if (to === 'town') glide(camRange('town')[0], 2000)
  look()
}

// ------------------------------------------------------------------ touch and places
export const onTap = (z: number, hit: (x: number, y: number) => boolean) => {
  const t = { z, hit }
  taps.add(t)
  return () => {
    taps.delete(t)
  }
}
export const tapAt = (x: number, y: number) =>
  !state.locked && [...taps].sort((a, b) => b.z - a.z).some((t) => t.hit(x, y))
export const mark = (name: SpotName, box: Box) => {
  spots[name] = box
}
export const spot = (name: SpotName) => spots[name]

// ------------------------------------------------------------------ opening
/**
 * Starts (again) from a saved farm, or a new one. Without `save` nothing is kept: scenes for checking. `again`: the same
 * player's farm, played elsewhere meanwhile. An open closet stays open over it, with the clothes being tried on.
 */
export function openFarm(o: Opening) {
  if (real)
    real = o // it waits for the end of the test
  else start(o)
}
function start(o: Opening) {
  clearTimeout(saving)
  clearTimeout(quiet)
  saving = undefined
  const had = (o.again && current.clothes?.have) || []
  at = o.clock
  goalsDay = farmDay()
  current = new Farm(farmDay(), o.state)
  hear(o.clock)
  sink = o.save ?? null
  keep = o.keep ?? null
  const inHouse = state.way === 'room' || state.way === 'wardrobe'
  const dressing = o.again && (state.sheet?.k === 'closet' || inHouse)
  const going = o.again && (wish || !!state.way)
  clearTimeout(step)
  wish = false
  state = {
    ...START,
    place: current.st.place,
    phase: phase(),
    shut: shut(),
    dim: dim(),
    test: real ? ++tests : 0,
  }
  const dressed = dressing && openCloset()
  light.value = due() ? sweep().from % 24 : hour()
  camera.x.value = camStart(state.place)
  changed()
  wish = !!going && !dressed && hasCloset()
  look()
  saw()
  // bought here, and refused, or the other phone's farm came first
  if (!state.scene && current.clothes && had.some((k) => !current.clothes!.have.includes(k)))
    say('That did not go through. Tabitha still has it.', 4600)
}

// ------------------------------------------------------------------ a test farm (dev/Panel.tsx)
/** Goes on with a copy of the farm at `t`, in hours since 1970 at home. Nothing of it is saved or sent. */
export function testFarm(t: number) {
  if (!real) {
    if (current.held?.from) return say('Put that down first.')
    flush()
    real = {
      state: current.st,
      clock: { ...at, clothes: current.clothes ?? undefined },
      save: sink ?? undefined,
      keep: keep ?? undefined,
    }
  }
  saw()
  start({
    state: JSON.parse(JSON.stringify(current.st)) as State,
    clock: {
      ...at,
      now: (t * 3600 - at.offset) * 1000,
      at: Date.now(),
      gifts: undefined,
      clothes: undefined,
    },
  })
}
/** Puts the real farm back as it was, or as the server has sent it meanwhile. */
export function endTest() {
  if (!real) return
  const o = real
  real = null
  start({ ...o, again: false }) // nothing bought in the test was ever the player's
}
