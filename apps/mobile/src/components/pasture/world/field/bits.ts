/** What flies, falls and rises when an action lands: small pieces that play once. Points on the glass are design px of the screen. */
import type { SkTypeface } from '@shopify/react-native-skia'
import { GY, PA, sample, TH, TW, WL, type Clip, type Fx } from '@biblemates/pasture'
import { fieldColors as fc } from '../../../../theme/pasture/field'
import type { Stage } from '../../stage'
import { camera, farm, spot } from '../../store'
import type { Live } from './live'
import { label, sprite, type Sprite } from './sprites'

export type Bit = Live & { ms: number }
type Track = NonNullable<Clip['an']>[number]
type Point = [number, number]

const DROP = `<svg width="15" height="15" viewBox="0 0 24 24"><path d="M12 2C18 9.500 20 13 20 16a8 8 0 0 1-16 0c0-3 2-6.500 8-14z" fill="${fc.drop}"/><path d="M8.500 15.500a4 4 0 0 0 3 3.500" stroke="${fc.white}" stroke-width="2.200" stroke-linecap="round" fill="none"/></svg>`
const RAIN = `<svg width="3.5" height="6" viewBox="0 0 3.5 6"><path d="M0 4A1.75 4 0 0 1 3.500 4A1.75 2 0 0 1 0 4Z" fill="${fc.drop}"/></svg>`
const dust = (color: string) =>
  `<svg width="5" height="5" viewBox="0 0 5 5"><circle cx="2.500" cy="2.500" r="2.500" fill="${color}"/></svg>`

/** At most this many crops are in the air; a long swipe picks the rest without a flight. */
const FLIGHTS = 24
/** Guide steps that count wood and stone in the guide card: what is won flies there (Hud, `.mt9`). */
const COUNTING = [0, 1, 2, 5]

let count = 0
/** `t` is the motion of the pieces in `art`; they show only while it runs. */
function bit(
  where: 'glass' | 'world',
  [x, y]: Point,
  t: Pick<Track, 'p' | 'k' | 'e' | 'd'> & Partial<Track>,
  ...art: Sprite[]
): Bit {
  const track: Track = { n: 0, delay: 0, it: 1, o: [0, 0], ...t }
  return {
    id: `bit ${++count}`,
    x,
    y,
    clip: { an: [track] },
    parts: art.map((s) => ({ ...s, steps: [{ n: 0 }] })),
    bit: where,
    ms: track.delay + track.d,
  }
}
const moved = (s: Sprite, dx: number, dy: number): Sprite => ({ ...s, x: s.x + dx, y: s.y + dy })

/** An arc from a to b, slow at both ends, turning into `end` of its size. */
function fly(
  art: Sprite,
  size: number,
  [ax, ay]: Point,
  [bx, by]: Point,
  o: { ms: number; arc: number; end: number; delay?: number },
) {
  const slow: Track = {
    n: 0,
    p: 'o',
    k: [
      [0, 0],
      [1, 1],
    ],
    e: [[0.45, 0.05, 0.55, 0.95]],
    d: 1,
    delay: 0,
    it: 1,
    fill: 3,
    o: [0, 0],
  }
  const mx = (bx - ax) / 2,
    my = Math.min(0, by - ay) - o.arc,
    steps = 16
  const k = Array.from({ length: steps + 1 }, (_, i) => {
    const u = sample(slow, i / steps)![0],
      v = 1 - u,
      size9 = 1 + (o.end - 1) * u
    return [
      i / steps,
      2 * u * v * mx + u * u * (bx - ax),
      2 * u * v * my + u * u * (by - ay),
      size9,
      size9,
    ]
  })
  return bit(
    'glass',
    [ax, ay],
    { p: 'ts', k, e: k.slice(1).map(() => [0, 0, 1, 1]), d: o.ms, delay: o.delay ?? 0 },
    moved(art, -size / 2, -size / 2),
  )
}

const toolButton = (stage: Stage): Point => {
  // where the design puts it, until the Hud says
  const b = spot('tool') ?? { x: 229, y: stage.height / 2 - 33, w: 62, h: 66 }
  return [b.x + b.w / 2, b.y + b.h / 2]
}

let flights = 0
/** The pieces for what an action answered. `rest`: only the +n labels, and they stand still. */
export function bitsFor(
  fx: Fx[],
  stage: Stage,
  px: number,
  face: SkTypeface | null,
  rest: boolean,
  filled = 0,
): Bit[] {
  const out: Bit[] = []
  let cam: Point | undefined
  const glass = (x: number, y: number): Point => {
    cam ??= [camera.x.value, camera.y.value]
    return [x - cam[0], y - cam[1]]
  }
  for (const f of fx) {
    if (f.t === 'well' && !rest) {
      const [x, y] = glass(WL * TW + 14, GY + 2 * TH - 25),
        [bx, by] = toolButton(stage)
      for (let i = 0; i < Math.min(6, filled); i++)
        out.push(
          fly(
            sprite('drop', () => DROP, px),
            15,
            [x + ((i % 3) - 1) * 6, y - 4],
            [bx - 2, by - 6],
            { ms: 460, arc: 44, end: 0.8, delay: i * 70 },
          ),
        )
    }
    if (!('c' in f)) continue
    const mid: Point = [f.c * TW + TW / 2, GY + f.r * TH + TH / 2]
    if (f.t === 'gain') {
      const from = glass(...mid),
        mixed = f.k === 'mixed'
      if (face) {
        const { image, width, height } = label(`+${f.n}`, face, px)
        const art = [image]
        if (mixed)
          art.push(
            moved(
              sprite('mixed 11', () => PA.packet('mixed', 11), px),
              width + 3,
              (height - 13.2) / 2,
            ),
          )
        out.push(
          bit(
            'glass',
            [from[0] - 14, from[1] - 20],
            {
              p: 'to',
              k: [
                [0, 0, 0, 1],
                [1, 0, -30, 0],
              ],
              e: [[0.23, 1, 0.32, 1]],
              d: 900,
            },
            ...art,
          ),
        )
      }
      if (rest || mixed) continue
      const { k } = f
      const to: Point = COUNTING.includes(farm().st.g)
        ? [k === 'wood' ? 26 : 160, 112 + stage.top]
        : toolButton(stage)
      out.push(
        fly(
          sprite(`${k} 24`, () => PA.mat(k, 24), px),
          24,
          from,
          to,
          { ms: 560, arc: 50, end: 0.7 },
        ),
      )
    }
    if (rest) continue
    if (f.t === 'puff')
      for (let i = 0; i < f.n; i++) {
        const a = (i * 6.283) / f.n,
          x = Math.round(Math.cos(a) * 15),
          y = Math.round(Math.sin(a) * 9 - 7)
        out.push(
          bit(
            'world',
            mid,
            {
              p: 'tso',
              k: [
                [0, 0, 0, 1, 1, 1],
                [1, x, y, 0.4, 0.4, 0],
              ],
              e: [[0, 0, 0.58, 1]],
              d: 450,
              o: [2.5, 2.5],
            },
            sprite(`dust ${f.color}`, () => dust(f.color), px),
          ),
        )
      }
    else if (f.t === 'water') {
      const [x, y] = glass(...mid),
        ease = [0.5, 0, 0.9, 0.6],
        art = sprite('rain', () => RAIN, px)
      const fall: Pick<Track, 'n' | 'd' | 'it' | 'fill' | 'o'> = {
        n: 0,
        d: 550,
        it: 1,
        fill: 1,
        o: [0, 0],
      }
      for (let i = 0; i < 4; i++) {
        const delay = i * 40
        out.push({
          id: `bit ${++count}`,
          x: x - 8 + i * 5,
          y: y + (i % 2) * 4,
          clip: {
            an: [
              {
                ...fall,
                delay,
                p: 't',
                k: [
                  [0, 0, -26],
                  [1, 0, 0],
                ],
                e: [ease],
              },
              {
                ...fall,
                n: 1,
                delay,
                p: 'o',
                k: [
                  [0, 1],
                  [0.85, 1],
                  [1, 0],
                ],
                e: [ease, ease],
              },
            ],
          },
          parts: [{ ...art, steps: [{ n: 1 }, { n: 0 }] }],
          bit: 'glass',
          ms: delay + 550,
        })
      }
    } else if (f.t === 'pick' && flights++ < FLIGHTS) {
      setTimeout(() => (flights = 0), 1200)
      const { k } = f
      out.push(
        fly(
          sprite(`${k} 22`, () => PA.produce(k, 22), px),
          22,
          glass(...mid),
          toolButton(stage),
          { ms: 560, arc: 46, end: 0.8 },
        ),
      )
    }
  }
  return out
}
