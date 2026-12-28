import { cssColor, SKY_HOURS } from '../../../../theme/pasture/ground'

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const HOURS = SKY_HOURS.map(([h, top, low, tint, star, glow]) => ({
  h,
  top: hex(top),
  low: hex(low),
  tint: hex(tint),
  star,
  glow,
}))

/** The sky at an hour. `top` and `low` are divided by the tint, for a view that multiplies it over them later; `skyTop` and `skyLow` are not. */
export function skyAt(hour: number) {
  'worklet'
  const h = ((hour % 24) + 24) % 24
  let i = 0
  while (i < HOURS.length - 2 && HOURS[i + 1].h <= h) i++
  const a = HOURS[i],
    b = HOURS[i + 1],
    t = Math.max(0, Math.min(1, (h - a.h) / (b.h - a.h)))
  const mix = (x: number[], y: number[]) => x.map((v, k) => v + (y[k] - v) * t)
  const tint = mix(a.tint, b.tint)
  const under = (c: number[]) => cssColor(c.map((v, k) => Math.min(255, (v / tint[k]) * 255)))
  return {
    skyTop: cssColor(mix(a.top, b.top)),
    skyLow: cssColor(mix(a.low, b.low)),
    top: under(mix(a.top, b.top)),
    low: under(mix(a.low, b.low)),
    tint: cssColor(tint),
    star: a.star + (b.star - a.star) * t,
    glow: a.glow + (b.glow - a.glow) * t,
  }
}

/** Left and top of the 70 px sun; `up` while it is in the sky. */
export function sunAt(h: number) {
  'worklet'
  const a = (h - 5.3) / 14.3
  return {
    x: 62 + a * 140,
    y: 62 - Math.sin(Math.max(0, Math.min(1, a)) * Math.PI) * 46,
    up: a > 0 && a < 1,
  }
}
/** Left and top of the 44 px moon. It comes up from behind the hills (their tops are at 88 to 132) and stands as high as the sun. */
export function moonAt(h: number) {
  'worklet'
  const m = ((h - 18.5 + 24) % 24) / 12.5
  return {
    x: -10 + m * 280,
    y: 140 - Math.sin(Math.max(0, Math.min(1, m)) * Math.PI) * 110,
    up: m > 0 && m < 1,
  }
}
