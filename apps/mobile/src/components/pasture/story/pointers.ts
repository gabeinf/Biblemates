/** Where the guide's arrow and dashed tiles go. Pure: the views and the canvas only draw this. */
import { BN, BX, COLS, GY, TH, TW, WL, type Farm } from '@biblemates/pasture'
import { GUIDE } from './steps'

export type Tile = [number, number]
/** `tool`, `left`, `town` are fixed on the screen; `world` rides with the view, its tip just above (x, y). */
export type Arrow = { at: 'tool' | 'left' | 'town' } | { at: 'world'; x: number; y: number }
export type Pointers = { arrow?: Arrow; ghosts?: Tile[] }

const OBJ = {
  barn: [(BN + 1.5) * TW, 166],
  well: [(WL + 0.5) * TW, 206],
  box: [(BX + 0.5) * TW, 214],
} as const

const six = ([c, r]: Tile) =>
  [0, 1, 2, 3, 4, 5].map((i): Tile => [c + (i % 3), r + Math.floor(i / 3)])

/** Picks six open tiles once. They only move if nothing in them is dug yet and they have scrolled out of view. */
function ghostSpot(f: Farm, cam: number, was: Tile | null): Tile | null {
  if (was) {
    const seen = was[0] * TW > cam - 2 && (was[0] + 3) * TW < cam + 232
    if (seen || six(was).some(([c, r]) => f.at(c, r)?.s)) return was
  }
  let best: Tile | null = null,
    far = Infinity
  for (let r = 5; r < 13; r++)
    for (let c = Math.ceil(cam / TW) + 1; c < Math.min(COLS, (cam + 215) / TW - 2); c++) {
      if (!six([c, r]).every(([x, y]) => f.open(x, y) && !f.at(x, y))) continue
      const d = Math.abs(c * TW - cam - 90) + Math.abs(r - 7) * 22
      if (d < far) [best, far] = [[c, r], d]
    }
  return best
}

// kept per farm: another one may have trees there
const spots = new WeakMap<Farm, Tile | null>()

export function pointers(
  f: Farm,
  view: { place: 'farm' | 'town'; rail: boolean; cam: number },
): Pointers {
  const { st } = f,
    g = st.intro ? GUIDE[st.g] : undefined
  if (!g) return {}
  if (view.place === 'town') return g.shop ? { arrow: { at: 'world', x: 1.85 * TW, y: 176 } } : {}
  if (g.k === 'town') return { arrow: { at: 'town' } }
  const tool = typeof g.tool === 'function' ? g.tool(f) : g.tool
  if (tool && st.tool !== tool) return view.rail ? {} : { arrow: { at: 'tool' } }
  if (g.at === 'ghost') {
    const spot = ghostSpot(f, view.cam, spots.get(f) ?? null)
    spots.set(f, spot)
    return { ghosts: spot ? six(spot).filter(([c, r]) => !f.at(c, r)) : [] }
  }
  if (g.at) {
    let best: { c: number; r: number; d: number; tree: boolean } | null = null,
      any = false
    for (const [k, t] of Object.entries(st.t)) {
      if (!g.at(t, f)) continue
      any = true
      const [c, r] = k.split(',').map(Number) as Tile
      const x = c * TW - view.cam,
        y = GY + r * TH
      if (x < 4 || x > 196 || y > 520) continue
      const d = Math.abs(x - 110) + Math.abs(y - 330)
      if (!best || d < best.d) best = { c, r, d, tree: t.d === 'tree' }
    }
    if (best)
      return {
        arrow: {
          at: 'world',
          x: (best.c + 0.5) * TW,
          y: GY + best.r * TH + (best.tree ? -28 : 4),
        },
      }
    if (any) return { arrow: { at: 'left' } }
    if (!g.obj) return {}
  }
  // waiting on the night: the box shows its own timer or Sold!
  if (g.k === 'sell' || !g.obj) return {}
  const [x, y] = OBJ[g.obj]
  return { arrow: { at: 'world', x, y: y + (g.obj === 'barn' && !st.barn ? 46 : 0) } }
}
