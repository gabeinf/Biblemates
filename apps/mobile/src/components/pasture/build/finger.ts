/** A finger in build mode: it drags the ghost in hand, or lays and lifts pieces along its way. input.ts calls these. */
import { key, PA, type Result } from '@biblemates/pasture'
import { tilesBetween } from '../stage'
import { farm, run, ui } from '../store'
import { pointAt } from '../world/field/Square'

type Tile = [number, number]
type Stroke = { at: Tile; seen: Set<string>; lay: string | null }

/** One stroke is one undo step. `lay`: the piece being laid, or null when putting away. */
let stroke: Stroke | null = null
/** Where on the ghost the finger took hold of it. */
let grip: Tile | null = null
let warned = false

export const buildHolds = () => !!stroke || !!grip

/** True: the finger works from here on. False: it moves the view. */
export function buildPress(c: number, r: number): boolean {
  const f = farm(),
    { build } = ui(),
    h = f.held
  if (!build) return false
  if (h) {
    if (c < h.c || c >= h.c + h.w || r < h.r || r >= h.r + h.h) return false
    grip = [c - h.c, r - h.r]
    return true
  }
  const k = build.k
  const goes =
    build.mode === 'away'
      ? !!f.at(c, r)?.o && !f.kept(c, r)
      : build.mode === 'place' && !!k && !!PA.D[k].line && f.canPut(c, r, k) && f.avail(k) > 0
  if (!goes) return false
  warned = false
  run((g) => g.snap())
  stroke = { at: [c, r], seen: new Set(), lay: build.mode === 'away' ? null : k }
  buildSlide(c, r)
  return true
}

/** The finger is on another tile. */
export function buildSlide(c: number, r: number) {
  if (grip) {
    const [dc, dr] = grip
    run((f) => f.moveHeld(c - dc, r - dr))
  }
  if (!stroke) return
  const { at: from, seen, lay } = stroke
  stroke.at = [c, r]
  for (const [x, y] of tilesBetween(from, [c, r])) {
    if (seen.has(key(x, y))) continue
    seen.add(key(x, y))
    run((f): Result => {
      const res = lay ? f.put(x, y, lay) : f.putAway(x, y)
      // a stroke explains itself once, not on every tile it crosses
      if (res.ok || !res.say) return res
      if (warned) return { ...res, say: undefined }
      warned = true
      return res
    })
  }
  pointAt(c, r)
}

export function buildLift() {
  grip = null
  if (!stroke) return
  stroke = null
  // a stroke that changed nothing is not an undo step
  run((f) => f.unsnap())
}
