/** Draws a parsed drawing with Skia. `compile` once per drawing (JS thread), `drawArt` every frame (worklet). */
import type {
  SkCanvas,
  SkColorFilter,
  SkPaint,
  SkPath,
  Skia as SkiaValue,
} from '@shopify/react-native-skia'
import type { Art, Node } from './parse'
import type { Pose } from './motion'

type SkiaApi = typeof SkiaValue
type Op = {
  i: number
  up: number[]
  m?: number[]
  op?: number
  dull?: SkColorFilter
  clip?: SkPath
  path?: SkPath
  fill?: SkPaint
  stroke?: SkPaint
}
type Rect = { x: number; y: number; width: number; height: number }
/** `ink`: where the drawing really paints at rest, in its own w x h space. Many reach outside their box. */
export type Compiled = {
  w: number
  h: number
  box: number[]
  ink: Rect
  ops: Op[]
  by: Record<number, Op>
}

const CAP = { butt: 0, round: 1, square: 2 },
  JOIN = { miter: 0, round: 1, bevel: 2 }
/** Three-row matrix from [a b c d e f]. */
export const m9 = (m: number[]) => {
  'worklet'
  return [m[0], m[2], m[4], m[1], m[3], m[5], 0, 0, 1]
}

const DULL = [
  0.412, 0.536, 0.054, 0, 0, 0.16, 0.786, 0.054, 0, 0, 0.16, 0.536, 0.304, 0, 0, 0, 0, 0, 1, 0,
]

export function compile(Skia: SkiaApi, art: Art): Compiled {
  const paint = (n: Node, color: string, alpha = 1) => {
    const p = Skia.Paint(),
      g = /url\(#([\w-]+)\)/.exec(color)
    p.setAntiAlias(true)
    if (g && art.grads[g[1]] && n.d) {
      const q = art.grads[g[1]],
        b = Skia.Path.MakeFromSVGString(n.d)!.computeTightBounds(),
        from = { x: b.x + q.x1 * b.width, y: b.y + q.y1 * b.height },
        colors = q.stops.map((s) => Skia.Color(s[1])),
        at = q.stops.map((s) => s[0])
      p.setShader(
        q.radial
          ? Skia.Shader.MakeRadialGradient(from, b.width / 2, colors, at, 0)
          : Skia.Shader.MakeLinearGradient(
              from,
              { x: b.x + q.x2 * b.width, y: b.y + q.y2 * b.height },
              colors,
              at,
              0,
            ),
      )
    } else p.setColor(Skia.Color(color))
    if (alpha < 1) p.setAlphaf(p.getColor()[3] * alpha)
    return p
  }
  const ops = art.nodes.map((n): Op => {
    const o: Op = { i: n.i, up: n.up, m: n.m, op: n.op }
    if (n.dull)
      // SVG filters work in linear light
      o.dull = Skia.ColorFilter.MakeCompose(
        Skia.ColorFilter.MakeLinearToSRGBGamma(),
        Skia.ColorFilter.MakeCompose(
          Skia.ColorFilter.MakeMatrix(DULL),
          Skia.ColorFilter.MakeSRGBToLinearGamma(),
        ),
      )
    if (n.clip) {
      const b = Skia.PathBuilder.Make()
      for (const d of n.clip) b.addPath(Skia.Path.MakeFromSVGString(d)!)
      o.clip = b.build()
    }
    if (n.d) {
      o.path = Skia.Path.MakeFromSVGString(n.d) ?? undefined
      if (o.path && n.evenodd)
        o.path = Skia.PathBuilder.Make().addPath(o.path).setFillType(1).build()
      if (n.fill && n.fill !== 'none') o.fill = paint(n, n.fill, n.fo)
      if (n.stroke) {
        const s = paint(n, n.stroke, n.so)
        s.setStyle(1)
        s.setStrokeWidth(n.sw ?? 1)
        s.setStrokeCap(CAP[n.cap ?? 'butt'])
        s.setStrokeJoin(JOIN[n.join ?? 'miter'])
        s.setStrokeMiter(4)
        if (n.dash)
          s.setPathEffect(
            Skia.PathEffect.MakeDash(n.dash.length % 2 ? [...n.dash, ...n.dash] : n.dash, 0),
          )
        o.stroke = s
      }
    }
    return o
  })
  const by: Record<number, Op> = Object.fromEntries(ops.map((o) => [o.i, o]))
  return { w: art.w, h: art.h, box: art.box, ink: inkOf(art, ops, by), ops, by }
}

function inkOf(art: Art, ops: Op[], by: Record<number, Op>): Rect {
  const k = Math.min(art.w / art.box[2], art.h / art.box[3]),
    xs: number[] = [],
    ys: number[] = []
  for (const [n, o] of ops.entries()) {
    const chain = [o, ...o.up.map((i) => by[i]).reverse()] // innermost first
    if (!o.path || chain.some((q) => q.op === 0)) continue
    const b = o.path.computeTightBounds(),
      s = (art.nodes[n].sw ?? 0) / 2
    for (const cx of [b.x - s, b.x + b.width + s])
      for (const cy of [b.y - s, b.y + b.height + s]) {
        let x = cx,
          y = cy
        for (const { m } of chain)
          if (m) [x, y] = [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
        xs.push((art.w - art.box[2] * k) / 2 + (x - art.box[0]) * k)
        ys.push((art.h - art.box[3] * k) / 2 + (y - art.box[1]) * k)
      }
  }
  const x = Math.min(0, ...xs),
    y = Math.min(0, ...ys)
  return { x, y, width: Math.max(art.w, ...xs) - x, height: Math.max(art.h, ...ys) - y }
}

/** Draws at 0,0 in the drawing's own size (its width and height attributes). Move and scale the canvas around it. */
export function drawArt(Skia: SkiaApi, c: SkCanvas, a: Compiled, p: Pose = {}) {
  'worklet'
  const k = Math.min(a.w / a.box[2], a.h / a.box[3])
  c.save()
  c.translate((a.w - a.box[2] * k) / 2, (a.h - a.box[3] * k) / 2)
  c.scale(k, k)
  c.translate(-a.box[0], -a.box[1])
  const open: number[] = [],
    pops: number[] = []
  const enter = (o: Op) => {
    const q = p[o.i],
      alpha = q?.o ?? o.op ?? 1
    let n = 1
    c.save()
    const m = q?.m ?? o.m
    if (m) c.concat(Skia.Matrix(m9(m)))
    if (o.clip) c.clipPath(o.clip, 1, true)
    if (alpha < 1 || o.dull) {
      const l = Skia.Paint()
      l.setAlphaf(alpha)
      if (o.dull) l.setColorFilter(o.dull)
      c.saveLayer(l)
      n++
    }
    open.push(o.i)
    pops.push(n)
  }
  const leave = (to: number) => {
    while (open.length > to) {
      for (let n = pops.pop()!; n > 0; n--) c.restore()
      open.pop()
    }
  }
  for (const o of a.ops) {
    let same = 0
    while (same < open.length && same < o.up.length && open[same] === o.up[same]) same++
    leave(same)
    for (let j = same; j < o.up.length; j++) enter(a.by[o.up[j]])
    if (p[o.i]?.o === 0) {
      enter(o)
      continue
    }
    enter(o)
    if (o.path) {
      if (o.fill) c.drawPath(o.path, o.fill)
      if (o.stroke) c.drawPath(o.path, o.stroke)
    }
  }
  leave(0)
  c.restore()
}
