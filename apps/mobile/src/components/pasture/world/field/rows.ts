/** Turns the plan of the field into pictures: what stands still is recorded once, what moves becomes a list for the UI thread. */
import type { SkPicture } from '@shopify/react-native-skia'
import type { Clip, Farm } from '@biblemates/pasture'
import { clip as clipOf } from '../../art'
import { Z } from '../../stage'
import { stillPicture, type Live } from './live'
import { bornAt, isFalling, moveAt, moveClip } from './moves'
import { planOf, type Item, type Soil } from './plan'
import {
  ACT,
  pieces,
  soilRim,
  soilTile,
  SPARK,
  sparkle,
  sprite,
  SWAY,
  type Part,
  type Sprite,
} from './sprites'

export type Layer = { z: number; still: SkPicture | null; live: Live[] }

const EASE = [0.42, 0, 0.58, 1]
/** Plants beside each other sway one after the other. */
const lag = (c: number, r: number) => -(c * 3 + r) * 90
const SWAYS = 3400

const sway = (it: Item): Clip => ({
  an: [
    {
      n: SWAY,
      p: 'r',
      k: [
        [0, -2.5],
        [0.5, 2.5],
        [1, -2.5],
      ],
      e: [EASE, EASE],
      d: 3000,
      delay: lag(it.c, it.r),
      it: 0,
      o: [it.w / 2, ((it.w * 72) / 64) * 0.86],
    },
  ],
})
const TWINKLE: NonNullable<Clip['an']>[number] = {
  n: SPARK,
  p: 'rs',
  k: [
    [0, 0, 0, 0],
    [0.5, 45, 1, 1],
    [1, 0, 0, 0],
  ],
  e: [EASE, EASE],
  d: 1800,
  delay: 0,
  it: 0,
  o: [4, 4],
}
const own = (it: Item): Clip => ({
  an: (clipOf(it.clip)?.an ?? []).map((t) =>
    t.d === SWAYS ? { ...t, delay: t.delay + lag(it.c, it.r) } : t,
  ),
})

/** Pictures are kept while what they show stays the same, so one hoed tile redraws one row. */
const kept = new Map<number | string, { sig: string; layer: Layer }>()
function layer(z: number, slot: number | string, sig: string, make: () => Omit<Layer, 'z'>) {
  const was = kept.get(slot)
  if (was?.sig === sig) return was.layer
  const made = { z, ...make() }
  kept.set(slot, { sig, layer: made })
  return made
}
const picture = (list: { x: number; y: number; sprite: Sprite }[]) =>
  list.length ? stillPicture(list) : null

/** The whole field, back to front. `px`: device pixels per design px. `rest`: the player asked for less motion. */
export function layersOf(f: Farm, px: number, rest: boolean): Layer[] {
  const { soil, flat, rows, many } = planOf(f, isFalling)
  const out = [soilLayer(soil, px)]
  const add = (z: number, items: Item[]) => {
    const sig = items
      .map((it) => `${it.at} ${it.art} ${bornAt(it.at)} ${moveAt(it.at)?.id ?? ''}`)
      .join('|')
    out.push(layer(z, z, `${px} ${rest} ${many}|${sig}`, () => things(items, px, many, rest)))
  }
  add(Z.flat, flat)
  rows.forEach((items, r) => add(Z.row(r), items))
  return out
}

function things(items: Item[], px: number, many: boolean, rest: boolean): Omit<Layer, 'z'> {
  const still: Parameters<typeof stillPicture>[0] = [],
    live: Live[] = []
  for (const it of items) {
    const whole = sprite(it.art, it.svg, px, it.dry),
      m = moveAt(it.at),
      act = m && { id: m.id, clip: moveClip(m.t, it.w, it.clip ? (it.w * 72) / 64 : it.w) },
      parts: Part[] = []
    let clip: Clip | undefined
    if (!rest && it.clip && !many) {
      clip = own(it)
      parts.push(...pieces(it.art, it.svg, it.clip, px))
    } else if (!rest && many && it.ripe && (it.c + it.r) % 3 === 0) {
      clip = sway(it)
      parts.push({ ...whole, steps: [{ n: ACT }, { n: SWAY }] })
    } else if (act) parts.push({ ...whole, steps: [{ n: ACT }] })
    else still.push({ x: it.x, y: it.y, sprite: whole })
    if (!rest && it.ripe && (it.c * 5 + it.r * 3) % 4 === 0) {
      clip = { an: [...(clip?.an ?? []), TWINKLE] }
      parts.push(sparkle(px))
    }
    if (parts.length)
      live.push({ id: `${it.at} ${it.art} ${bornAt(it.at)}`, x: it.x, y: it.y, clip, act, parts })
  }
  return { still: picture(still), live }
}

function soilLayer(soil: Soil[], px: number): Layer {
  const popping = (s: Soil) => {
    const m = moveAt(s.at)
    return m?.t === 'pop' ? m : undefined
  }
  const sig = soil.map((s) => `${s.at} ${s.join}${s.wet ? 'w' : ''}${popping(s)?.id ?? ''}`)
  return layer(Z.soil, 'soil', `${px}|${sig.join('|')}`, () => {
    // edges first, then dry, then wet: a tile reaches 1 px over its neighbor
    const rims = soil.filter((s) => !(s.join & 4)),
      still = soil.filter((s) => !popping(s)),
      tile = (s: Soil) => ({ x: s.x, y: s.y, sprite: soilTile(s.join, s.wet, px) })
    return {
      still: picture([
        ...rims.map((s) => ({ x: s.x, y: s.y + 8, sprite: soilRim(s.join, s.wet, px) })),
        ...still.filter((s) => !s.wet).map(tile),
        ...still.filter((s) => s.wet).map(tile),
      ]),
      live: soil.flatMap((s) => {
        const m = popping(s)
        if (!m) return []
        const act = { id: m.id, clip: moveClip('pop', 28, 22) }
        return [
          { id: m.id, x: s.x, y: s.y, act, parts: [{ ...tile(s).sprite, steps: [{ n: ACT }] }] },
        ]
      }),
    }
  })
}
