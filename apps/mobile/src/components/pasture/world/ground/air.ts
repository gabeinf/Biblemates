/** The sun, the moon and everything small that floats. Drawing functions run on the UI thread. */
import { Skia, type SkCanvas, type SkPaint, type SkPath } from '@shopify/react-native-skia'
import { COLS, TW } from '@biblemates/pasture'
import { air } from '../../../../theme/pasture/ground'

export const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 83) % 299,
  y: (i * 47) % 178,
  r: i % 5 === 0 ? 1.3 : 0.75,
  a: 0.5 + (i % 3) * 0.25,
}))

// ------------------------------------------------------------------ CSS filters on the hills
const saturate = (s: number) => [
  0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0, 0,
  0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0, 0,
  0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0, 0,
  0, 0, 0, 1, 0,
] // prettier-ignore
const brightness = (b: number) => [b, 0, 0, 0, 0, 0, b, 0, 0, 0, 0, 0, b, 0, 0, 0, 0, 0, 1, 0]
const sepia = (a: number) => {
  const to = [0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131]
  return [0, 1, 2].flatMap((r) => [
    ...[0, 1, 2].map((c) => (r === c ? 1 - a : 0) + a * to[r * 3 + c]),
    0,
    0,
  ]).concat([0, 0, 0, 1, 0]) // prettier-ignore
}
const hue = (deg: number) => {
  const c = Math.cos((deg * Math.PI) / 180),
    s = Math.sin((deg * Math.PI) / 180)
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0, 0,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0, 0,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0, 0,
    0, 0, 0, 1, 0,
  ] // prettier-ignore
}
/** A layer paint that filters like the CSS list: the first matrix applies first. */
export function filtered(...steps: number[][]): SkPaint {
  const p = Skia.Paint()
  const f = steps.map((m) => Skia.ColorFilter.MakeMatrix(m))
  p.setColorFilter(f.reduce((inner, outer) => Skia.ColorFilter.MakeCompose(outer, inner)))
  return p
}
export const hillFilter = (barn: number, season: number) =>
  !barn
    ? [saturate(0.3), sepia(0.28), brightness(0.97)]
    : season === 2
      ? [hue(-42), saturate(1.25)]
      : season === 3
        ? [saturate(0.18), brightness(1.3)]
        : null
export const nightShop = () => [brightness(0.68), saturate(0.75)]

// ------------------------------------------------------------------ paints
export function fill(color: string) {
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color(color))
  return p
}
function stroke(color: string, width: number) {
  const p = fill(color)
  p.setStyle(1)
  p.setStrokeWidth(width)
  p.setStrokeCap(1)
  return p
}
/** Fades from the middle: draw a circle of radius 1 and scale the canvas. */
export function radial(colors: string[], stops: number[]) {
  const p = Skia.Paint()
  p.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: 0, y: 0 },
      1,
      colors.map((c) => Skia.Color(c)),
      stops,
      0,
    ),
  )
  return p
}

/** CSS ease-in-out, close enough for a drift. */
function ease(x: number) {
  'worklet'
  return (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2
}
/** Values at offsets `at` of a loop, eased step by step. */
export function keys(f: number, at: number[], v: number[]) {
  'worklet'
  let i = 0
  while (i < at.length - 2 && f >= at[i + 1]) i++
  return v[i] + (v[i + 1] - v[i]) * ease((f - at[i]) / (at[i + 1] - at[i]))
}
/** 0 → 1 → 0, `ms` each way. */
export function alternate(t: number, ms: number) {
  'worklet'
  const f = (((t / ms) % 2) + 2) % 2
  return ease(f > 1 ? 2 - f : f)
}
const loop = (t: number, ms: number) => {
  'worklet'
  return (((t % ms) + ms) % ms) / ms
}

function oval(c: SkCanvas, p: SkPaint, x: number, y: number, rx: number, ry: number) {
  'worklet'
  c.save()
  c.translate(x, y)
  c.scale(rx, ry)
  c.drawCircle(0, 0, 1, p)
  c.restore()
}

// ------------------------------------------------------------------ weather
/** Petals in spring, leaves in autumn, snow in winter. */
export function weather(season: number) {
  const snow = season === 3
  const leaf = (w: number, h: number) =>
    Skia.Path.MakeFromSVGString(
      `M0 ${h * 0.7}A${w * 0.7} ${h * 0.7} 0 0 1 ${w * 0.7} 0H${w}V${h * 0.3}A${w * 0.7} ${h * 0.7} 0 0 1 ${w * 0.3} ${h}H0Z`,
    )!
  const colors = snow ? [air.snow] : season === 2 ? air.leaves : air.petals
  return Array.from({ length: [9, 0, 12, 26][season] }, (_, n) => {
    const d = (snow ? 9 : 13) + ((n * 7) % 6),
      w = snow ? 3 + (n % 3) * 1.5 : 7 + (n % 3),
      h = snow ? w : w * 0.7
    const paint = fill(colors[n % colors.length])
    paint.setAlphaf(0.9)
    return {
      left: (n * 61) % 299,
      d: d * 1000,
      delay: ((n * 2.7) % d) * 1000,
      w,
      h,
      x: -30 - ((n * 37) % 90),
      r: snow ? 0 : 360 + n * 40,
      path: snow ? null : leaf(w, h),
      paint,
    }
  })
}
export function drawWeather(c: SkCanvas, ms: number, bits: ReturnType<typeof weather>) {
  'worklet'
  for (const b of bits) {
    const f = loop(ms + b.delay, b.d)
    c.save()
    c.translate(b.left + b.x * f + b.w / 2, -14 + 680 * f + b.h / 2)
    c.rotate(b.r * f, 0, 0)
    c.translate(-b.w / 2, -b.h / 2)
    if (b.path) c.drawPath(b.path, b.paint)
    else c.drawCircle(b.w / 2, b.h / 2, b.w / 2, b.paint)
    c.restore()
  }
}

// ------------------------------------------------------------------ the air of the hour
const star = () =>
  Skia.Path.MakeFromSVGString('M0-3.5L.56-.56L3.5 0L.56.56L0 3.5L-.56.56L-3.5 0L-.56-.56Z')!
export const sparklePath = () =>
  Skia.Path.MakeFromSVGString('M0-5.5L1.1-1.1L5.5 0L1.1 1.1L0 5.5L-1.1 1.1L-5.5 0L-1.1-1.1Z')!

const BIRDS: [number, number, number][] = [
  [4, 8, 1],
  [24, 3, 0.8],
  [40, 14, 0.9],
  [56, 6, 0.7],
]
export function airKit() {
  const shoot = Skia.Paint()
  shoot.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: -27, y: 0 },
      { x: 27, y: 0 },
      [Skia.Color(air.white), Skia.Color(air.clear)],
      null,
      0,
    ),
  )
  return {
    fog: radial([air.whiteSoft, air.clear], [0, 1]),
    dew: fill(air.white),
    star: star(),
    wings: BIRDS.map(([x, y, k], i) => ({
      y,
      i,
      path: Skia.Path.MakeFromSVGString(
        `M${x} ${y}q${4 * k} ${-5 * k} ${6 * k} 0q${2 * k} ${-5 * k} ${6 * k} 0`,
      )!,
    })),
    wing: stroke(air.wing, 1.7),
    shoot,
  }
}
export type AirKit = {
  fog: SkPaint
  dew: SkPaint
  star: SkPath
  wings: { y: number; i: number; path: SkPath }[]
  wing: SkPaint
  shoot: SkPaint
}

/** Mist and dew at first light, birds then and in the gold hour, a shooting star late at night. */
export function drawAir(c: SkCanvas, ms: number, phase: string, k: AirKit) {
  'worklet'
  if (phase === 'dawn') {
    const mist = [
      [262, 17000, 1, 0],
      [356, 23000, 0.75, 1],
      [470, 20000, 0.6, 0],
    ]
    for (const [top, d, a, back] of mist) {
      const f = alternate(ms, d),
        x = -46 + 96 * (back ? 1 - f : f)
      k.fog.setAlphaf(a)
      oval(c, k.fog, -0.4 * 299 + 0.9 * 299 + x, top + 37, 0.9 * 299, 37)
    }
    for (let i = 0; i < 16; i++) {
      const f = loop(ms + i * 410, 3200),
        o = keys(f, [0, 0.7, 0.84, 1], [0, 0, 1, 0]),
        s = 0.3 + 0.7 * o
      k.dew.setAlphaf(o * 0.95)
      c.save()
      c.translate(((i * 71) % 292) + 3.5, 300 + ((i * 47) % 230) + 3.5)
      c.scale(s, s)
      c.drawPath(k.star, k.dew)
      c.restore()
    }
  }
  if (phase === 'dawn' || phase === 'gold') {
    const f = Math.min(1, loop(ms, 26000) / 0.55)
    c.save()
    c.translate(-80 + 460 * f, 128 + 14 - 48 * f)
    for (const w of k.wings) {
      const s = 1 - 0.75 * alternate(ms + w.i * 170, 420)
      c.save()
      c.translate(0, w.y)
      c.scale(1, s)
      c.translate(0, -w.y)
      c.drawPath(w.path, k.wing)
      c.restore()
    }
    c.restore()
  }
  if (phase === 'late') {
    const f = loop(ms, 14000)
    if (f <= 0.91 || f >= 0.97) return
    const go = ease((f - 0.91) / 0.06)
    k.shoot.setAlphaf(f < 0.925 ? (f - 0.91) / 0.015 : (0.97 - f) / 0.045)
    c.save()
    c.translate(277 - 170 * go, 26.75 + 76 * go)
    c.rotate(-24, 0, 0)
    c.drawRect({ x: -27, y: -0.75, width: 54, height: 1.5 }, k.shoot)
    c.restore()
  }
}

// ------------------------------------------------------------------ fireflies and chimney smoke
export function fireflyKit() {
  const glow = fill(air.fireflyGlow)
  glow.setMaskFilter(Skia.MaskFilter.MakeBlur(0, 3.5, true))
  return { core: fill(air.firefly), glow }
}
export function drawFireflies(
  c: SkCanvas,
  ms: number,
  from: number,
  k: { core: SkPaint; glow: SkPaint },
  fade: number,
) {
  'worklet'
  const at = [0, 0.3, 0.6, 0.8, 1]
  for (let i = 0; i < 44; i++) {
    const left = (i * 167) % (COLS * TW)
    if (left < from - 20 || left > from + 320) continue
    const f = loop(ms + i * 700, 5000),
      o = keys(f, at, [0.1, 1, 0.2, 0.9, 0.1]),
      x = left + 2 + keys(f, at, [0, 8, -5, -9, 0]),
      y = 290 + ((i * 53) % 310) + 2 + keys(f, at, [0, -10, -16, -5, 0])
    k.glow.setAlphaf(o * fade)
    k.core.setAlphaf(o * fade)
    c.drawCircle(x, y, 4, k.glow)
    c.drawCircle(x, y, 2, k.core)
  }
}

/** Three puffs' worth of CSS `smk` for each home: it grows from the corner of its 12 px box. */
export function drawSmoke(c: SkCanvas, ms: number, at: number[][], paint: SkPaint) {
  'worklet'
  for (let k = 0; k < at.length; k++)
    for (let i = 0; i < 2; i++) {
      const t = ms - i * 1400 - k * 500
      if (t < 0) continue
      const f = loop(t, 3000),
        go = 1 - (1 - f) * (1 - f),
        s = 0.4 + 1.3 * go
      paint.setAlphaf(f < 0.2 ? (f / 0.2) * 0.75 : ((1 - f) / 0.8) * 0.75)
      c.drawCircle(at[k][0] + 6 * s + 9 * go, at[k][1] + 8 * s - 20 * go, 3 * s, paint)
    }
}
