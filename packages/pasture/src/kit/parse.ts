/**
 * The art library (src/art) returns small SVG strings. This turns one into a flat list Skia can draw: every shape a path,
 * inherited paint resolved, groups kept only where something has to move, fade or clip. Pure, so it runs in Jest.
 */
export type Mat = [number, number, number, number, number, number]
export type Node = {
  /** Index in document order: clips.json points at nodes by it. */
  i: number
  /** The groups around it, outermost first, that carry a transform, opacity or clip. */
  up: number[]
  m?: Mat
  op?: number
  clip?: string[]
  d?: string
  fill?: string
  stroke?: string
  sw?: number
  cap?: 'round' | 'square'
  join?: 'round' | 'bevel'
  dash?: number[]
  fo?: number
  so?: number
  /** `filter="url(#pdull)"`: drawn at a quarter of its saturation. */
  dull?: boolean
  evenodd?: boolean
}
export type Gradient = {
  stops: [number, string][]
  x1: number
  y1: number
  x2: number
  y2: number
  /** From the middle of the shape to its edge. */
  radial?: boolean
}
export type Art = {
  w: number
  h: number
  box: [number, number, number, number]
  nodes: Node[]
  grads: Record<string, Gradient>
}

const num = (s: string | undefined, d = 0) => (s === undefined ? d : parseFloat(s))
const mul = (a: Mat, b: Mat): Mat => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
]
export function parseTransform(s: string): Mat {
  let m: Mat = [1, 0, 0, 1, 0, 0]
  for (const [, f, a] of s.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const v = a
        .trim()
        .split(/[\s,]+/)
        .map(parseFloat),
      rad = (v[0] * Math.PI) / 180
    if (f === 'translate') m = mul(m, [1, 0, 0, 1, v[0], v[1] || 0])
    else if (f === 'scale') m = mul(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0])
    else if (f === 'matrix') m = mul(m, v as Mat)
    else if (f === 'rotate') {
      const r: Mat = [Math.cos(rad), Math.sin(rad), -Math.sin(rad), Math.cos(rad), 0, 0]
      m =
        v.length > 1
          ? mul(mul(mul(m, [1, 0, 0, 1, v[1], v[2]]), r), [1, 0, 0, 1, -v[1], -v[2]])
          : mul(m, r)
    }
  }
  return m
}
const oval = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z`
function shape(tag: string, a: Record<string, string>): string | undefined {
  if (tag === 'path') return a.d
  if (tag === 'circle') return oval(num(a.cx), num(a.cy), num(a.r), num(a.r))
  if (tag === 'ellipse') return oval(num(a.cx), num(a.cy), num(a.rx ?? a.ry), num(a.ry ?? a.rx))
  if (tag === 'line') return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`
  if (tag !== 'rect') return undefined
  const x = num(a.x),
    y = num(a.y),
    w = num(a.width),
    h = num(a.height)
  const rx = Math.min(num(a.rx ?? a.ry), w / 2),
    ry = Math.min(num(a.ry ?? a.rx), h / 2)
  if (!rx || !ry) return `M${x} ${y}h${w}v${h}h${-w}Z`
  return `M${x + rx} ${y}h${w - 2 * rx}a${rx} ${ry} 0 0 1 ${rx} ${ry}v${h - 2 * ry}a${rx} ${ry} 0 0 1 ${-rx} ${ry}h${2 * rx - w}a${rx} ${ry} 0 0 1 ${-rx} ${-ry}v${2 * ry - h}a${rx} ${ry} 0 0 1 ${rx} ${-ry}Z`
}
const PAINT = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'fill-opacity',
  'stroke-opacity',
  'fill-rule',
] as const

/** #rgba is read as black by Skia's parser: spell it out. */
const color = (c: string) =>
  /^#[\da-f]{4}$/i.test(c) ? '#' + [...c.slice(1)].map((x) => x + x).join('') : c

const cache = new Map<string, Art>()
/** The same drawing always answers the same object. */
export function parseArt(source: string): Art {
  // Coins and cans number their clip on every call: without the number, equal drawings share one entry.
  const svg = source.replace(/\b(pc|can)\d+(?=["\)])/g, '$1')
  const hit = cache.get(svg)
  if (hit) return hit
  const out: Art = { w: 0, h: 0, box: [0, 0, 0, 0], nodes: [], grads: {} }
  type Frame = {
    tag: string
    paint: Record<string, string>
    up: number[]
    skip?: 'clip' | 'defs'
    id?: string
    /** Size of the HTML box (foreignObject) around it, which centers what is inside. */
    inside?: [number, number]
  }
  const stack: Frame[] = [{ tag: '', paint: {}, up: [] }]
  const clips: Record<string, string[]> = {}
  let i = -1
  for (const [, close, tag, raw, self] of svg.matchAll(
    /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g,
  )) {
    const top = stack[stack.length - 1]
    if (close) {
      if (stack.length > 1) stack.pop()
      continue
    }
    if (stack.length === 1 && tag !== 'svg') continue // signs come in a span
    i++
    const a: Record<string, string> = {}
    for (const [, k, v] of raw.matchAll(/([\w:-]+)="([^"]*)"/g)) a[k] = v
    const f: Frame = {
      tag,
      paint: top.paint,
      up: top.up,
      skip: top.skip,
      id: top.id,
      inside: top.inside,
    }
    if (tag === 'foreignObject') f.inside = [num(a.width), num(a.height)]
    if (PAINT.some((k) => a[k] !== undefined)) {
      f.paint = { ...top.paint }
      for (const k of PAINT) if (a[k] !== undefined) f.paint[k] = a[k]
    }
    if (tag === 'svg') {
      if (stack.length === 1) {
        const v = a.viewBox?.split(/[\s,]+/).map(Number)
        out.box = (v ?? [0, 0, num(a.width), num(a.height)]) as Art['box']
        out.w = num(a.width, out.box[2])
        out.h = num(a.height, out.box[3])
      } else {
        // a drawing inside a drawing
        const v = a.viewBox?.split(/[\s,]+/).map(Number),
          w = num(a.width, v?.[2]),
          h = num(a.height, v?.[3])
        const k = v ? Math.min(w / v[2], h / v[3]) : 1
        const x = num(a.x) + (top.inside ? (top.inside[0] - w) / 2 : 0),
          y = num(a.y) + (top.inside ? (top.inside[1] - h) / 2 : 0)
        f.inside = undefined
        out.nodes.push({
          i,
          up: top.up,
          m: v
            ? [k, 0, 0, k, x + (w - v[2] * k) / 2 - v[0] * k, y + (h - v[3] * k) / 2 - v[1] * k]
            : [1, 0, 0, 1, x, y],
        })
        f.up = [...top.up, i]
      }
    } else if (tag === 'defs' || tag === 'filter') f.skip = 'defs'
    else if (tag === 'clipPath') {
      f.skip = 'clip'
      f.id = a.id
      clips[a.id] = []
    } else if (tag === 'linearGradient') {
      f.skip = 'defs'
      f.id = a.id
      out.grads[a.id] = { stops: [], x1: num(a.x1), y1: num(a.y1), x2: num(a.x2, 1), y2: num(a.y2) }
    } else if (tag === 'radialGradient') {
      f.skip = 'defs'
      f.id = a.id
      out.grads[a.id] = { stops: [], x1: 0.5, y1: 0.5, x2: 1, y2: 0.5, radial: true }
    } else if (tag === 'stop') out.grads[f.id!].stops.push([num(a.offset), color(a['stop-color'])])
    else {
      const d = shape(tag, a)
      if (f.skip === 'clip') d && clips[f.id!].push(d)
      else if (!f.skip) {
        const p = f.paint,
          n: Node = { i, up: top.up }
        if (a.transform) n.m = parseTransform(a.transform)
        const drop = /transform:translateY\(([-\d.]+)px\)/.exec(a.style ?? '') // the water in the can
        if (drop) n.m = [1, 0, 0, 1, 0, num(drop[1])]
        if (a.opacity !== undefined) n.op = num(a.opacity)
        if (/\b(smk|bn-smile|bn-m1)\b/.test(a.class ?? '')) n.op = 0 // smoke and the other mouths show only in a clip
        const cp = /url\(#([\w-]+)\)/.exec(a['clip-path'] ?? '')
        if (cp) n.clip = clips[cp[1]]
        if (/pdull/.test(a.filter ?? '')) n.dull = true
        if (d !== undefined) {
          n.d = d
          n.fill = color(p.fill ?? '#000')
          if (p.stroke && p.stroke !== 'none') {
            n.stroke = color(p.stroke)
            n.sw = num(p['stroke-width'], 1)
            if (p['stroke-linecap'] && p['stroke-linecap'] !== 'butt')
              n.cap = p['stroke-linecap'] as Node['cap']
            if (p['stroke-linejoin'] && p['stroke-linejoin'] !== 'miter')
              n.join = p['stroke-linejoin'] as Node['join']
            if (p['stroke-dasharray']) n.dash = p['stroke-dasharray'].split(/[\s,]+/).map(Number)
          }
          if (p['fill-opacity']) n.fo = num(p['fill-opacity'])
          if (p['stroke-opacity']) n.so = num(p['stroke-opacity'])
          if (p['fill-rule'] === 'evenodd') n.evenodd = true
        }
        out.nodes.push(n)
        f.up = [...top.up, i]
      }
    }
    if (!self) stack.push(f)
  }
  cache.set(svg, out)
  return out
}
