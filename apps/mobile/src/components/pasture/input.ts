/**
 * Fingers on the world. The view moves on the UI thread; the farm's rules live on the JS thread. So a finger that lands asks
 * `press` whether the tool has a job there, and until it knows, nothing moves (a view only moves after 5 px anyway).
 */
import { useEffect } from 'react'
import {
  cancelAnimation,
  makeMutable,
  useFrameCallback,
  useReducedMotion,
  withDecay,
} from 'react-native-reanimated'
import { usePanGesture, type GestureTouchEvent } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import { GY, key, TH, TW } from '@biblemates/pasture'
import { buildHolds, buildLift, buildPress, buildSlide } from './build/finger'
import { camRange, tileAt, tilesBetween, type Stage } from './stage'
import { camera, farm, onTap, run, setUi, tapAt, ui, useUi } from './store'
import { move } from './world/field/moves'
import { townOf, spots, under } from './world/ground/town'
import { pointAt, square } from './world/field/Square'

type Tile = [number, number]
const SWING_MS = 300

// ------------------------------------------------------------------ the tool under a finger
let brush: { at: Tile; seen: Set<string> } | null = null
let warned = false
let swing: ReturnType<typeof setInterval> | undefined

/** One tile, one action. A touch explains itself once, not on every tile it crosses. */
const work = (c: number, r: number) =>
  run((f) => {
    const res = f.act(c, r)
    if (res.ok || !res.say) return res
    if (warned) return { ...res, say: undefined }
    warned = true
    return res
  })

function sweep(to: Tile) {
  if (!brush) return
  const from = brush.at
  brush.at = to
  for (const [c, r] of tilesBetween(from, to)) {
    const k = key(c, r)
    if (!brush || brush.seen.has(k)) continue
    brush.seen.add(k)
    work(c, r)
  }
  pointAt(...to)
}

/**
 * A finger lands on tile c,r (at world point `at`). True: it works from here on. False: it moves the view.
 * On a building no tool works: what is drawn there stands in front of the tiles behind it.
 */
export function press(c: number, r: number, at?: [number, number]): boolean {
  lift()
  warned = false
  if (ui().rail && ui().place === 'farm') setUi({ rail: false })
  const f = farm()
  if (ui().build) return buildPress(c, r)
  if (at && under(spots(townOf(f)), ...at)) return false
  // with empty hands `useful` is true for what is ripe, and nothing else
  if (!f.useful(c, r)) return false
  brush = { at: [c, r], seen: new Set() }
  sweep([c, r])
  swing = setInterval(() => {
    if (!brush) return
    const [x, y] = brush.at
    if (farm().at(x, y)?.d && farm().useful(x, y)) work(x, y)
  }, SWING_MS)
  return true
}
/** The finger enters another tile. False: it walked off the last tree or stone, and moves the view from now on. */
export function slide(c: number, r: number): boolean {
  if (buildHolds()) {
    buildSlide(c, r)
    return true
  }
  if (!brush) return false
  const { tool } = farm().st
  if ((tool === 'axe' || tool === 'pick') && !farm().useful(c, r)) {
    lift()
    square.value = { ...square.value, on: false }
    return false
  }
  sweep([c, r])
  return true
}
export function lift() {
  buildLift()
  brush = null
  clearInterval(swing)
}

/** A tap on the ground. */
export function tapTile(x: number, y: number, rest = false): boolean {
  const [c, r] = tileAt(x, y),
    f = farm()
  if (ui().build || !f.open(c, r)) return false
  if (f.st.tool !== 'hand') {
    pointAt(c, r)
    work(c, r)
    return true
  }
  const p = f.at(c, r)?.p
  if (p && !f.ripe(p) && !rest) move(key(c, r), 'hop')
  run((g) => g.tapHand(c, r))
  return true
}

// ------------------------------------------------------------------ the finger itself
type Finger = {
  n: number
  id: number
  x: number
  y: number
  /** Where the view is held: this point of the glass, this camera. */
  x0: number
  y0: number
  camX: number
  camY: number
  /** The same, from where it entered its last tile: should the tool have no job there. */
  last: { x0: number; y0: number; camX: number; camY: number } | null
  c: number
  r: number
  /** On other tiles than its first: near the edges the view scrolls. */
  roams: boolean
  working: boolean
  pans: boolean
  moved: boolean
  speed: number
  at: number
}
export const finger = makeMutable<Finger | null>(null)
/** True from the touch until it drifts or lifts. `finger` is changed in place, so this is what tells of a drag. */
export const resting = makeMutable(false)
/** Fingers so far. */
const count = makeMutable(0)
/** What `press` said about finger `n`, and `slide` later: `slid` when it walked off its last job. */
const answer = makeMutable({ n: 0, works: false, slid: false })

function ask(n: number, c: number, r: number, at: [number, number]) {
  answer.value = { n, works: press(c, r, at), slid: false }
}
function enter(n: number, c: number, r: number) {
  if ((brush || buildHolds()) && !slide(c, r)) answer.value = { n, works: false, slid: true }
}
type Throw = { speed: number; min: number; max: number }
function release(x: number, y: number, tap: boolean, flick: (Throw & { from: number }) | null) {
  if (brush || buildHolds()) lift()
  else if (tap) tapAt(x, y)
  else if (flick) {
    // it was gone before the answer came, and it was the view it meant to move
    camera.x.value = flick.from
    if (flick.speed) throwView(flick)
  }
}
function throwView({ speed, min, max }: Throw) {
  'worklet'
  camera.x.value = withDecay({ velocity: speed * 1000, deceleration: 0.995, clamp: [min, max] })
}

const NEAR_EDGE = 0.07
/** Design px per ms. */
const EDGE_SPEED = 0.1
/** Points a finger may drift and still tap. */
const DRIFT = 5
/** Resting this long before letting go, it does not throw. */
const REST_MS = 80

/** Answers one gesture (compose inside). */
export function useInput(stage: Stage) {
  const place = useUi((s) => s.place)
  const locked = useUi((s) => s.locked || !!s.scene || !!s.ride || !!s.room)
  const building = useUi((s) => !!s.build)
  const rest = useReducedMotion()
  const [min, max] = camRange(place)
  const { u, pan, width } = stage
  const tilts = place === 'farm' && !building && pan.max > pan.min
  useEffect(() => onTap(10, (x, y) => tapTile(x, y, rest)), [rest])
  useEffect(() => {
    if (locked) lift()
    return lift
  }, [locked])

  const track = (f: Finger) => {
    'worklet'
    const c = Math.floor((f.x / u + camera.x.value) / TW),
      r = Math.floor((f.y / u + camera.y.value - GY) / TH)
    if (c === f.c && r === f.r) return
    f.c = c
    f.r = r
    f.roams = true
    f.last = { x0: f.x, y0: f.y, camX: camera.x.value, camY: camera.y.value }
    scheduleOnRN(enter, f.n, c, r)
  }
  const follow = (f: Finger) => {
    'worklet'
    if (!f.pans) {
      const known = answer.value.n === f.n
      f.working = known && answer.value.works
      if (!known || f.working) {
        // tiles crossed before the answer count too
        track(f)
        return
      }
      f.pans = true
      if (answer.value.slid) {
        f.moved = true
        Object.assign(f, f.last)
      }
    }
    const dx = f.x - f.x0,
      dy = f.y - f.y0
    if (Math.max(Math.abs(dx), Math.abs(dy)) > DRIFT) {
      f.moved = true
      if (square.value.on) square.value = { ...square.value, on: false }
    }
    if (!f.moved) return
    camera.x.value = Math.max(min, Math.min(max, f.camX - dx / u))
    if (tilts) camera.y.value = Math.max(pan.min, Math.min(pan.max, f.camY - dy / u))
  }

  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet'
    const f = finger.value
    if (!f) return
    // the answer can come after the finger has stopped moving
    if (!f.pans) follow(f)
    // less motion stops the scrolling under a tool, not under the ghost or a line being built
    if (!f.working || !f.roams || (rest && !building)) return
    const at = f.x / u / width,
      way = at < NEAR_EDGE ? -1 : at > 1 - NEAR_EDGE ? 1 : 0
    if (!way) return
    camera.x.value = Math.max(
      min,
      Math.min(max, camera.x.value + way * EDGE_SPEED * Math.min(50, timeSincePreviousFrame ?? 0)),
    )
    track(f)
  })

  const down = (e: GestureTouchEvent) => {
    'worklet'
    cancelAnimation(camera.x)
    const t = e.changedTouches[0],
      n = (count.value += 1),
      two = e.numberOfTouches > 1,
      c = Math.floor((t.x / u + camera.x.value) / TW),
      r = Math.floor((t.y / u + camera.y.value - GY) / TH)
    resting.value = !two
    finger.value = {
      n,
      id: t.id,
      x: t.x,
      y: t.y,
      x0: t.x,
      y0: t.y,
      camX: camera.x.value,
      camY: camera.y.value,
      last: null,
      c,
      r,
      roams: false,
      working: false,
      pans: two,
      moved: two,
      speed: 0,
      at: Date.now(),
    }
    if (two) scheduleOnRN(lift)
    else scheduleOnRN(ask, n, c, r, [t.x / u + camera.x.value, t.y / u + camera.y.value])
  }
  const drag = (e: GestureTouchEvent) => {
    'worklet'
    const f = finger.value,
      t = f && e.changedTouches.find((q) => q.id === f.id)
    if (!f || !t) return
    const now = Date.now(),
      v = (f.x - t.x) / u / Math.max(4, now - f.at)
    f.speed = f.speed * 0.4 + v * 0.6
    f.at = now
    f.x = t.x
    f.y = t.y
    if (Math.max(Math.abs(f.x - f.x0), Math.abs(f.y - f.y0)) > DRIFT) resting.value = false
    follow(f)
  }
  const up = (taps: boolean) => {
    'worklet'
    const f = finger.value
    finger.value = null
    resting.value = false
    if (!f) return
    const drift = Math.max(Math.abs(f.x - f.x0), Math.abs(f.y - f.y0)),
      // a view that keeps gliding would carry the tiles away from under the next piece
      speed = !rest && !building && Date.now() - f.at < REST_MS ? f.speed : 0,
      known = f.pans || answer.value.n === f.n
    scheduleOnRN(
      release,
      f.x / u + camera.x.value,
      f.y / u + camera.y.value,
      taps && !f.moved && drift <= DRIFT,
      known
        ? null
        : { from: Math.max(min, Math.min(max, f.camX - (f.x - f.x0) / u)), speed, min, max },
    )
    if (f.pans && f.moved && speed) throwView({ speed, min, max })
  }
  return usePanGesture({
    enabled: !locked,
    onTouchesDown: down,
    onTouchesMove: drag,
    onTouchesUp: (e) => {
      'worklet'
      const f = finger.value,
        t = f && e.changedTouches.find((q) => q.id === f.id)
      if (f && t) {
        // a fast finger's last stretch comes only with the lift
        f.x = t.x
        f.y = t.y
        follow(f)
      }
      up(true)
    },
    onTouchesCancel: () => {
      'worklet'
      up(false)
    },
  })
}
