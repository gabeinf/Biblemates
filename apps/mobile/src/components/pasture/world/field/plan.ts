/** What stands where on the field, as plain data: which drawing at which point, in design px. No Skia, no React. */
import { PA, TH, TW, type Farm, type Tile } from '@biblemates/pasture'
import { cornerOf } from '../../stage'

/** `join`: which neighbors are soil too. 1 north, 2 east, 4 south, 8 west. */
export type Soil = { at: string; x: number; y: number; join: number; wet: boolean }
export type Item = {
  /** Its tile, "c,r". */
  at: string
  c: number
  r: number
  /** Names the drawing: the same name is always the same picture. */
  art: string
  svg: () => string
  x: number
  y: number
  w: number
  /** Its motion in clips.json. */
  clip?: string
  ripe?: boolean
  /** A weed on a farm nobody lives on yet is dry. */
  dry?: boolean
}
export type Plan = {
  soil: Soil[]
  flat: Item[]
  rows: Map<number, Item[]>
  /** More than 30 plants: only every third ripe one sways, as a whole. */
  many: boolean
}

const MANY = 30
const { C, D } = PA
const wide = (id: string) =>
  C[id].tree ? 38 : id === 'grapes' ? 35 : id === 'corn' || id === 'sunflower' ? 33 : 31

/** Neighbor bits of a joining piece. Fences and walls also reach a gate beside them. */
function joins(f: Farm, c: number, r: number, k: string) {
  if (!D[k].join) return 0
  const on = (x: number, y: number, side = false) => {
    const o = f.at(x, y)?.o
    return o === k || (side && !D[k].flat && o === 'gate')
  }
  return (
    (on(c, r - 1) ? 1 : 0) |
    (on(c + 1, r, true) ? 2 : 0) |
    (on(c, r + 1) ? 4 : 0) |
    (on(c - 1, r, true) ? 8 : 0)
  )
}

function itemOf(f: Farm, t: Tile, at: string, c: number, r: number, falling: boolean): Item | null {
  const [x, y] = cornerOf(c, r),
    base = { at, c, r }
  if (t.d === 'tree') {
    const k = (c + r) % 2
    return { ...base, art: `tree${k}`, svg: () => PA.deadTree(k), x: x - 7, y: y + TH - 55, w: 42 }
  }
  if (t.d) {
    const d = t.d,
      dry = d === 'weed' && !f.st.barn
    return { ...base, art: dry ? 'dry' : d, svg: () => PA.debrisSvg(d), x, y: y - 5, w: 28, dry }
  }
  if (t.o) {
    const o = t.o,
      m = joins(f, c, r, o),
      sea = f.sea()
    const svg = () => {
      PA.pieceSea(sea)
      return PA.piece(o, m)
    }
    return { ...base, art: `${o}/${m}${o === 'shade' ? `@${sea}` : ''}`, svg, x, y: y - 11, w: 28 }
  }
  if (!t.p) return null
  const s = f.stage(t.p, falling ? 0 : t.w),
    id = s === 0 && t.p.mx ? 'mixed' : t.p.id,
    w = wide(t.p.id)
  return {
    ...base,
    art: `plant/${id}/${s}`,
    svg: () => PA.plantSvg(id, s, w),
    x: x + TW / 2 - w / 2,
    y: y + (s ? 15 : TH / 2) - (((w * 72) / 64) * 62.5) / 72,
    w,
    clip: `plant/${t.p.id}/${s}`,
    ripe: s === 3,
  }
}

/** `falling`: tiles whose water is still in the air, so their seeds have not sprouted yet. */
export function planOf(f: Farm, falling: ReadonlySet<string>): Plan {
  const soil: Soil[] = [],
    flat: Item[] = [],
    rows = new Map<number, Item[]>()
  let plants = 0
  for (const at in f.st.t) {
    const t = f.st.t[at],
      [c, r] = at.split(',').map(Number)
    if (t.p) plants++
    if (t.s) {
      const on = (x: number, y: number) => !!f.at(x, y)?.s
      const [x, y] = cornerOf(c, r)
      const join =
        (on(c, r - 1) ? 1 : 0) |
        (on(c + 1, r) ? 2 : 0) |
        (on(c, r + 1) ? 4 : 0) |
        (on(c - 1, r) ? 8 : 0)
      soil.push({ at, x, y, join, wet: !!t.w })
    }
    const item = itemOf(f, t, at, c, r, falling.has(at))
    if (!item) continue
    if (t.o && D[t.o].flat && D[t.o].line) flat.push(item)
    else if (rows.has(r)) rows.get(r)!.push(item)
    else rows.set(r, [item])
  }
  soil.sort((a, b) => a.y - b.y || a.x - b.x)
  flat.sort((a, b) => a.r - b.r || a.c - b.c)
  rows.forEach((row) => row.sort((a, b) => a.c - b.c))
  return { soil, flat, rows, many: plants > MANY }
}
