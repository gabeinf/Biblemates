/** Every drawing of the field, baked once to an image at device scale. */
import {
  PaintStyle,
  Skia,
  StrokeJoin,
  type SkCanvas,
  type SkImage,
  type SkTypeface,
} from '@shopify/react-native-skia'
import { drawArt, pose, type Clip, type Compiled } from '@biblemates/pasture'
import { fieldColors as fc } from '../../../../theme/pasture/field'
import { clip as clipOf, drawing } from '../../art'

export type Mat = number[]
/** Where a baked image lies, in the drawing's own size, and its size in pixels. */
export type Sprite = {
  image: SkImage
  x: number
  y: number
  w: number
  h: number
  iw: number
  ih: number
}
/** One node that moves: the still matrix before it, its own at rest, its opacity at rest. */
export type Step = { n: number; pre?: Mat; m?: Mat; o?: number }
/** A piece of a drawing that moves as one. `post` undoes the still matrices the image already holds. */
export type Part = Sprite & { steps: Step[]; post?: Mat }

/** Moves of a whole item. The nodes of a drawing count from 0. */
export const ACT = -1,
  SWAY = -2,
  SPARK = -3

const SPARKLE = `<svg width="8" height="8" viewBox="0 0 24 24"><path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="${fc.spark}"/></svg>`
/** sepia(.75) saturate(.75) brightness(1.05), as one matrix. */
const DRY = [
  0.5124, 0.6375, 0.1498, 0, 0, 0.2896, 0.7853, 0.1374, 0, 0, 0.2441, 0.4987, 0.3124, 0, 0, 0, 0, 0,
  1, 0,
]

export const mul = (a: Mat, b: Mat): Mat => {
  'worklet'
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ]
}
const inverse = ([a, b, c, d, e, f]: Mat): Mat => {
  const k = a * d - b * c
  return [d / k, -b / k, -c / k, a / k, (c * f - d * e) / k, (b * e - a * f) / k]
}

type Box = { x: number; y: number; width: number; height: number }
function bake(box: Box, px: number, draw: (c: SkCanvas) => void): Sprite {
  const iw = Math.ceil(box.width * px) + 2,
    ih = Math.ceil(box.height * px) + 2,
    s = Skia.Surface.Make(iw, ih)
  if (!s) throw new Error(`cannot bake ${iw} x ${ih}`)
  const c = s.getCanvas()
  c.translate(1, 1)
  c.scale(px, px)
  c.translate(-box.x, -box.y)
  draw(c)
  s.flush()
  return {
    image: s.makeImageSnapshot(),
    x: box.x - 1 / px,
    y: box.y - 1 / px,
    w: iw / px,
    h: ih / px,
    iw,
    ih,
  }
}

const kept = new Map<string, unknown>()
/** Keeps what `make` made under `id`, at this device scale. */
function once<T>(id: string, px: number, make: () => T): T {
  const k = `${px}|${id}`
  if (!kept.has(k)) kept.set(k, make())
  return kept.get(k) as T
}

/** A whole drawing. `id` names it, `svg` is asked only the first time. */
export const sprite = (id: string, svg: () => string, px: number, dry = false) =>
  once(id, px, () => {
    const a = drawing(svg())
    return bake(a.ink, px, (c) => {
      if (dry) {
        const p = Skia.Paint()
        p.setColorFilter(Skia.ColorFilter.MakeMatrix(DRY))
        c.saveLayer(p)
      }
      drawArt(Skia, c, a)
      if (dry) c.restore()
    })
  })

/** The twinkle on every fourth ripe plant, at 18, 2 of it. */
export const sparkle = (px: number): Part => ({
  ...sprite('sparkle', () => SPARKLE, px),
  steps: [{ n: ACT }, { n: SPARK, pre: [1, 0, 0, 1, 18, 2] }],
})

/** A drawing cut into the pieces its clip moves, so playing it costs one image per piece. */
export const pieces = (id: string, svg: () => string, clip: string, px: number) =>
  once(`${id} in pieces`, px, () => cut(drawing(svg()), clipOf(clip), px))

function cut(a: Compiled, clip: Clip | undefined, px: number): Part[] {
  const moving = new Set((clip?.an ?? []).map((t) => t.n)),
    // what the clip hides or holds differently for as long as it plays is baked in
    held = pose(clip && { hide: clip.hide, op: clip.op, tf: clip.tf }, 0),
    // room for a part that is held outside where it rests
    pad = clip?.tf ? 6 : 0,
    ink = {
      x: a.ink.x - pad,
      y: a.ink.y - pad,
      width: a.ink.width + 2 * pad,
      height: a.ink.height + 2 * pad,
    },
    k = Math.min(a.w / a.box[2], a.h / a.box[3]),
    fit = [
      k,
      0,
      0,
      k,
      (a.w - a.box[2] * k) / 2 - a.box[0] * k,
      (a.h - a.box[3] * k) / 2 - a.box[1] * k,
    ],
    runs: { key: string; chain: number[]; ops: Compiled['ops'] }[] = []
  for (const op of a.ops) {
    if (!op.path) continue
    const all = [...op.up, op.i],
      chain = all.slice(0, all.findLastIndex((n) => moving.has(n)) + 1),
      key = chain.join()
    if (runs.at(-1)?.key === key) runs.at(-1)!.ops.push(op)
    else runs.push({ key, chain, ops: [op] })
  }
  return runs.map(({ chain, ops }) => {
    const steps: Step[] = [{ n: ACT }]
    let pre: Mat = fit,
      rest: Mat = fit
    for (const n of chain) {
      const m = held[n]?.m ?? a.by[n].m,
        op = held[n]?.o ?? a.by[n].op
      if (m) rest = mul(rest, m)
      if (moving.has(n)) {
        steps.push({ n, pre, m, o: op })
        pre = [1, 0, 0, 1, 0, 0]
      } else if (m) pre = mul(pre, m)
    }
    const image = bake(ink, px, (c) => drawArt(Skia, c, { ...a, ops }, held))
    return chain.length ? { ...image, steps, post: inverse(rest) } : { ...image, steps }
  })
}

/** One tile of soil: rounded where it has no neighbor, reaching 1 px under the next one. */
export const soilTile = (join: number, wet: boolean, px: number) =>
  once(`soil ${join}${wet}`, px, () => {
    const [n, e, s, w] = [1, 2, 4, 8].map((b) => !!(join & b)),
      width = 28 + (e ? 1 : 0),
      height = 22 + (s ? 1 : 0)
    return bake({ x: 0, y: 0, width, height }, px, (c) => {
      const p = Skia.Paint()
      p.setAntiAlias(true)
      c.clipRRect(corners(width, height, [n || w, n || e, s || e, s || w]), 1, true)
      p.setColor(Skia.Color(wet ? fc.wet : fc.soil))
      c.drawRect(Skia.XYWHRect(0, 0, width, height), p)
      p.setColor(Skia.Color(wet ? fc.wetLine : fc.soilLine))
      for (const [y, h] of [
        [5, 2],
        [12, 2],
        [19, 4],
      ])
        c.drawRect(Skia.XYWHRect(0, y, width, h), p)
    })
  })
/** The edge that shows under a tile with grass to the south. */
export const soilRim = (join: number, wet: boolean, px: number) =>
  once(`rim ${join & 10}${wet}`, px, () => {
    const e = !!(join & 2),
      w = !!(join & 8),
      width = 28 + (e ? 1 : 0)
    return bake({ x: 0, y: 0, width, height: 16.5 }, px, (c) => {
      const p = Skia.Paint()
      p.setAntiAlias(true)
      p.setColor(Skia.Color(wet ? fc.wetRim : fc.soilRim))
      c.drawRRect(corners(width, 16.5, [true, true, e, w]), p)
    })
  })
/** `square`: top left, top right, bottom right, bottom left. */
function corners(width: number, height: number, square: boolean[]) {
  const [topLeft, topRight, bottomRight, bottomLeft] = square.map((s) => ({
    x: s ? 0 : 9,
    y: s ? 0 : 9,
  }))
  return { rect: Skia.XYWHRect(0, 0, width, height), topLeft, topRight, bottomRight, bottomLeft }
}

const SIZE = 13,
  EDGE = 3
/** "+10" in white on a dark outline, its line 13 px high type. Its box starts at 0,0. */
export const label = (text: string, face: SkTypeface, px: number) =>
  once(`label ${text}`, px, () => {
    const font = Skia.Font(face, SIZE),
      ids = font.getGlyphIDs(text),
      m = font.getMetrics(),
      at = [] as { x: number; y: number }[]
    let x = 0
    for (const w of font.getGlyphWidths(ids)) {
      at.push({ x, y: 0 })
      x += w
    }
    const high = m.descent - m.ascent,
      box = { x: -EDGE, y: -EDGE, width: x + 2 * EDGE, height: high + 2 * EDGE }
    const image = bake(box, px, (c) => {
      const p = Skia.Paint()
      p.setAntiAlias(true)
      p.setStyle(PaintStyle.Stroke)
      p.setStrokeWidth(EDGE)
      p.setStrokeJoin(StrokeJoin.Miter)
      p.setStrokeMiter(4)
      p.setColor(Skia.Color(fc.labelEdge))
      c.drawGlyphs(ids, at, 0, -m.ascent, font, p)
      p.setStyle(PaintStyle.Fill)
      p.setColor(Skia.Color(fc.white))
      c.drawGlyphs(ids, at, 0, -m.ascent, font, p)
    })
    return { image, width: x, height: high }
  })
