/**
 * The animals that are out right now. The canvas draws them, the views over it speak for them, and both read this.
 * Steps are decided here on the JS thread, a few times a second; the walk between two tiles plays on the UI thread.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { makeMutable, type SharedValue } from 'react-native-reanimated'
import { BN, TH, TW, type Farm } from '@biblemates/pasture'
import { cornerOf } from '../../stage'
import { clock, farm, hour, phase, run, say, setUi, ui, useUi } from '../../store'
import { guideStep } from '../../story/guide'
import {
  barnabyBusy,
  cast,
  gathers,
  helloOf,
  nearest,
  sleepy,
  talkOf,
  ways,
  type Member,
  type Way,
} from './flock'

export type Mode = 'still' | 'wk' | 'gz' | 'zz'
/** A walk from one spot to another: the box's top left, world px, on `clock`. `hop`: when it last jumped. */
export type Walk = {
  x0: number
  y0: number
  x: number
  y: number
  t0: number
  ms: number
  hop: number
}
export type Walker = Member & {
  mode: Mode
  flip: boolean
  walk: SharedValue<Walk>
  /** `clock` ms: when it may set off again. */
  next: number
  stay: number
  hellos: number
}
export type Hello = { id: number; name: string; text: string }

const PACE = { barnaby: 900, sheep: 1100, critter: 1100 }
const HELLO_MS = 2100
const STAY_MS = 2600
/** A sheet or a ride he was on is off the screen by then. */
const BACK_MS = 480

let herd: Walker[] = []
let owner: Farm | null = null
let parked = false
let hello: Hello | null = null
let hellos = 0
let quiet: ReturnType<typeof setTimeout> | undefined
let version = 0
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const tell = () => {
  version++
  listeners.forEach((l) => l())
}
export const useHerd = () => {
  useSyncExternalStore(subscribe, () => version)
  return { herd, hello }
}
export const walkers = () => herd
/** Is Barnaby out walking? Gone at once when something else draws him, back when that has left. */
export function useBarnabyOut() {
  const busy = useUi(barnabyBusy)
  const [out, setOut] = useState(!busy)
  if (busy && out) setOut(false)
  useEffect(() => {
    if (busy) return
    const t = setTimeout(() => setOut(true), BACK_MS)
    return () => clearTimeout(t)
  }, [busy])
  return out
}

const place = (m: Pick<Member, 'w' | 'h'>, c: number, r: number) => {
  const [x, y] = cornerOf(c, r)
  return { x: x + TW / 2 - m.w / 2, y: y + TH - 4 - m.h }
}
/** Where it is now, part of the way if it is walking. */
export function whereIs(w: Walker, now = clock.value) {
  const s = w.walk.value,
    t = s.ms ? Math.max(0, Math.min(1, (now - s.t0) / s.ms)) : 1
  return { x: s.x0 + (s.x - s.x0) * t, y: s.y0 + (s.y - s.y0) * t }
}

const asleep = (w: Member) => sleepy(w, farm().st.day, hour(), phase())

/** Brings the herd up to date with the farm. Whoever may stay where they stand, stays. */
export function sync() {
  const f = farm()
  if (f !== owner) {
    herd = []
    hello = null
    parked = false
  }
  owner = f
  if (ui().place === 'town') parked = false // he drove the player there
  const old = new Map(herd.map((w) => [w.name, w]))
  herd = cast(f, phase(), parked).map((m, i) => {
    const was = old.get(m.name),
      stays = was && m.ok(was.c, was.r)
    if (was && stays) return { ...was, ...m, c: was.c, r: was.r }
    const at = place(m, m.c, m.r),
      walk = { x0: at.x, y0: at.y, ...at, t0: 0, ms: 0, hop: -1e9 }
    if (was) was.walk.value = walk
    return {
      ...m,
      mode: asleep(m) ? 'zz' : 'still',
      flip: false,
      walk: was?.walk ?? makeMutable(walk),
      next: clock.value + 1200 + i * 700,
      stay: 0,
      hellos: was?.hellos ?? 0,
    } satisfies Walker
  })
  tell()
}

/** The cart has stopped with its right edge at `x` and its wheels at `y`: Barnaby steps out of it to the porch. */
export function park(x: number, y: number) {
  parked = true
  sync()
  const w = herd.find((a) => a.kind === 'barnaby')!
  Object.assign(w, { c: BN + 3, r: 3, flip: !asleep(w), mode: asleep(w) ? 'zz' : 'wk' })
  const to = place(w, w.c, w.r),
    from = w.mode === 'wk' ? { x0: x - w.w, y0: y - w.h } : { x0: to.x, y0: to.y }
  w.walk.value = { ...from, ...to, t0: clock.value, ms: PACE.barnaby, hop: -1e9 }
  tell()
}

/** Falls asleep, wakes, arrives, or sets off. `rest`: reduced motion, nobody walks. */
export function step(rest: boolean, pick = Math.random) {
  const now = clock.value
  let dirty = false
  for (const w of herd) {
    const z = asleep(w)
    if (z !== (w.mode === 'zz')) {
      w.mode = z ? 'zz' : w.kind === 'barnaby' ? 'still' : 'gz'
      // his lying down is its own drawing, never mirrored
      if (z && w.kind === 'barnaby') w.flip = false
      dirty = true
    }
    const s = w.walk.value
    if (w.mode === 'wk' && now >= s.t0 + s.ms) {
      w.mode = w.kind === 'barnaby' ? 'still' : 'gz'
      dirty = true
    }
    if (rest || z || w.mode === 'wk' || now < w.next || now < w.stay || ui().locked || ui().scene)
      continue
    w.next = now + 3500 + pick() * 5000
    const all = ways(w.ok, w.c, w.r),
      way = all.length ? choose(w, all, pick) : wayOut(w)
    if (!way) continue
    const at = place(w, way.c, way.r)
    w.walk.value = {
      x0: s.x,
      y0: s.y,
      ...at,
      t0: now,
      ms: way.d * PACE[w.kind],
      hop: s.hop,
    }
    w.c = way.c
    w.r = way.r
    // Barnaby is drawn facing left, the rest facing right
    if (way.dx) w.flip = w.kind === 'barnaby' ? way.dx > 0 : way.dx < 0
    w.mode = 'wk'
    w.next += way.d * PACE[w.kind]
    dirty = true
  }
  if (dirty) {
    herd = [...herd]
    tell()
  }
}
/** Boxed in by what was tilled or placed around and under it: straight to the nearest grass. */
function wayOut(w: Walker): Way | null {
  if (w.kind !== 'sheep' || w.ok(w.c, w.r)) return null
  const [c, r] = nearest(w.ok, w.c, w.r)
  return c === w.c && r === w.r
    ? null
    : { c, r, d: Math.abs(c - w.c) + Math.abs(r - w.r), dx: Math.sign(c - w.c) }
}
/** Any way at all, except that a flock that is gathering heads for the house. */
function choose(w: Walker, all: Way[], pick: () => number): Way {
  const far = (c: number, r: number) => Math.abs(c - 73) + Math.abs(r - 4) * 1.5
  if (w.kind === 'sheep' && gathers(phase()) && far(w.c, w.r) > 8)
    return all.reduce((a, b) => (far(b.c, b.r) < far(a.c, a.r) ? b : a))
  return all[Math.floor(pick() * all.length)]
}

/** The animal under a world point, the nearer row first. Its touch area is larger than it looks. */
export function animalAt(x: number, y: number): Walker | undefined {
  const busy = barnabyBusy(ui())
  return herd
    .filter((w) => !busy || w.kind !== 'barnaby')
    .sort((a, b) => b.r - a.r)
    .find((w) => {
      const p = whereIs(w)
      return x >= p.x - 7 && x <= p.x + w.w + 7 && y >= p.y - 9 && y <= p.y + w.h + 9
    })
}

/** A tap: the first talk of the farm day opens the card, after that a short hello. */
export function greet(name: string, rest = false) {
  const w = herd.find((a) => a.name === name)
  if (!w) return
  const f = farm(),
    { st } = f
  w.stay = clock.value + STAY_MS
  // during the guide he repeats what it asks for
  const step = w.kind === 'barnaby' && st.g < 99 ? guideStep(f) : null
  if (step) return say(`Barnaby: “${step.line}”`, 5000)
  const z = w.mode === 'zz'
  if (st.met[w.name] !== st.day) {
    run((x) => {
      x.meet(w.name)
      x.st.tool = 'hand'
    })
    setUi({
      scene: { k: 'talk', who: w.name, ...talkOf(w.f, f, phase(), z) },
      line: null,
      rail: false,
    })
    return
  }
  if (!rest) w.walk.value = { ...w.walk.value, hop: clock.value }
  hello = { id: ++hellos, name: w.name, text: helloOf(w.f, z, w.hellos++) }
  clearTimeout(quiet)
  quiet = setTimeout(() => {
    hello = null
    tell()
  }, HELLO_MS)
  tell()
}
