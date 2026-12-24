/**
 * Plays clips.json: the demo's CSS motion, measured per drawing and state. A clip lists what to hide and which nodes move.
 * `sample` is a worklet-safe pure function of time, so every loop can hang on one clock.
 */
/** Per keyframe: offset, then the values in `Track.p` order. */
export type Track = {
  n: number
  /** The moves, applied in order: t (x y, px) r (deg) s (x y) k (skewX, deg) o (opacity). */
  p: string
  k: number[][]
  /** Easing of each step: [x1 y1 x2 y2] or a step count (jump-none). */
  e: (number[] | number)[]
  /** ms */ d: number
  delay: number
  /** 0 = forever */ it: number
  /** alternate, reverse */ alt?: 1
  rev?: 1
  /** 1 backwards, 2 forwards, 3 both */ fill?: number
  /** pivot */ o: [number, number]
  /** the node's own matrix, when the motion comes on top of it */ b?: number[]
}
export type Clip = {
  hide?: number[]
  op?: Record<string, number>
  tf?: Record<string, number[]>
  an?: Track[]
}
export type Pose = Record<number, { m?: number[]; o?: number }>

export function bezier(x1: number, y1: number, x2: number, y2: number, x: number) {
  'worklet'
  if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1
  let lo = 0,
    hi = 1,
    t = x
  for (let i = 0; i < 22; i++) {
    const u = 1 - t,
      q = 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t
    if (q < x) lo = t
    else hi = t
    t = (lo + hi) / 2
  }
  const u = 1 - t
  return 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t
}
/** The values of one track at `ms` since its start, or null while it does not apply. */
export function sample(a: Track, ms: number): number[] | null {
  'worklet'
  const t = ms - a.delay,
    fill = a.fill ?? 0
  let n = Math.floor(t / a.d),
    f = t / a.d - n
  if (t < 0) {
    if (!(fill & 1)) return null
    n = 0
    f = 0
  } else if (a.it && n >= a.it) {
    if (!(fill & 2)) return null
    n = a.it - 1
    f = 1
  }
  if ((a.alt ? n % 2 === 1 : false) !== !!a.rev) f = 1 - f
  const k = a.k
  let i = 0
  while (i < k.length - 2 && f >= k[i + 1][0]) i++
  const from = k[i],
    to = k[i + 1],
    e = a.e[i]
  let u = (f - from[0]) / (to[0] - from[0] || 1)
  if (typeof e === 'number') u = Math.min(1, Math.floor(u * e) / (e - 1))
  else if (e[0] !== e[1] || e[2] !== e[3]) u = bezier(e[0], e[1], e[2], e[3], u)
  const out: number[] = []
  for (let j = 1; j < from.length; j++) out.push(from[j] + (to[j] - from[j]) * u)
  return out
}
/** Applies the moves in `p`, in order, around the pivot. The result replaces the node's own matrix. */
export function toMatrix(p: string, v: number[], o: [number, number], b?: number[]): number[] {
  'worklet'
  let m = [1, 0, 0, 1, o[0], o[1]],
    j = 0
  const by = (n: number[]) => {
    m = [
      m[0] * n[0] + m[2] * n[1],
      m[1] * n[0] + m[3] * n[1],
      m[0] * n[2] + m[2] * n[3],
      m[1] * n[2] + m[3] * n[3],
      m[0] * n[4] + m[2] * n[5] + m[4],
      m[1] * n[4] + m[3] * n[5] + m[5],
    ]
  }
  for (let i = 0; i < p.length; i++) {
    const c = p[i]
    if (c === 't') by([1, 0, 0, 1, v[j], v[j + 1]])
    else if (c === 's') by([v[j], 0, 0, v[j + 1], 0, 0])
    else if (c === 'r') {
      const r = (v[j] * Math.PI) / 180
      by([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0])
    } else if (c === 'k') by([1, 0, Math.tan((v[j] * Math.PI) / 180), 1, 0, 0])
    j += c === 't' || c === 's' ? 2 : 1
  }
  if (b) by(b)
  by([1, 0, 0, 1, -o[0], -o[1]])
  return m
}
/** Every node's matrix and opacity at `ms`. Pass a phase offset to keep neighbors out of step. */
export function pose(clip: Clip | undefined, ms: number): Pose {
  'worklet'
  const out: Pose = {}
  if (!clip) return out
  for (const i of clip.hide ?? []) out[i] = { o: 0 }
  for (const k in clip.op ?? {}) out[+k] = { ...out[+k], o: clip.op![k] }
  for (const k in clip.tf ?? {}) out[+k] = { ...out[+k], m: clip.tf![k] }
  for (const a of clip.an ?? []) {
    const v = sample(a, ms)
    if (!v) continue
    // opacity, when animated, is always the last channel
    const had = out[a.n] ?? {},
      fades = a.p.endsWith('o')
    out[a.n] = {
      m: a.p !== 'o' ? toMatrix(a.p, v, a.o, a.b) : had.m,
      o: fades ? v[v.length - 1] : had.o,
    }
  }
  return out
}
