/** What moves on the field: one picture a frame, drawn from baked images on the UI thread. */
import { useDerivedValue, useSharedValue } from 'react-native-reanimated'
import {
  BlendMode,
  createPicture,
  FilterMode,
  MipmapMode,
  Picture,
  Skia,
  type SkCanvas,
  type SkPicture,
} from '@shopify/react-native-skia'
import { pose, type Clip } from '@biblemates/pasture'
import { camera, clock } from '../../store'
import { mul, type Part, type Sprite } from './sprites'

export type Live = {
  /** Its motion starts when this name is first drawn. */
  id: string
  x: number
  y: number
  clip?: Clip
  /** A shake or a hop on top, which starts on its own. */
  act?: { id: string; clip: Clip }
  parts: Part[]
  /** Shows only while its clip runs. On the `glass` it stays put while the world moves. */
  bit?: 'glass' | 'world'
}

/** Beside the view by less than this, a thing may still reach into it. */
const LEFT = 112,
  RIGHT = 330

export function drawLive(
  c: SkCanvas,
  items: Live[],
  from: Record<string, number>,
  now: number,
  left: number,
  top: number,
) {
  'worklet'
  const paint = Skia.Paint()
  for (const it of items) {
    // everything starts together, seen or not: plants must not sprout as the view reaches them
    const t = now - (from[it.id] ??= now),
      ta = it.act ? now - (from[it.act.id] ??= now) : 0,
      glass = it.bit === 'glass'
    if (!glass && (it.x < left - LEFT || it.x > left + RIGHT)) continue
    const p = pose(it.clip, t)
    if (it.act) Object.assign(p, pose(it.act.clip, ta))
    for (const part of it.parts) {
      let m = [1, 0, 0, 1, it.x + (glass ? left : 0), it.y + (glass ? top : 0)],
        alpha = 1,
        on = true
      for (const s of part.steps) {
        const q = p[s.n]
        if (!q && it.bit) on = false
        if (s.pre) m = mul(m, s.pre)
        const own = q?.m ?? s.m
        if (own) m = mul(m, own)
        if (q?.o !== undefined) alpha *= q.o / (s.o ?? 1)
      }
      if (!on || alpha <= 0) continue
      if (part.post) m = mul(m, part.post)
      paint.setAlphaf(Math.min(1, alpha))
      c.save()
      c.concat([m[0], m[2], m[4], m[1], m[3], m[5], 0, 0, 1])
      c.drawImageRectOptions(
        part.image,
        { x: 0, y: 0, width: part.iw, height: part.ih },
        { x: part.x, y: part.y, width: part.w, height: part.h },
        FilterMode.Linear,
        MipmapMode.None,
        paint,
      )
      c.restore()
    }
  }
}

/** Plays `items` until it is given others. Names it has seen keep their time. */
export function Moving({ items }: { items: Live[] | Readonly<{ value: Live[] }> }) {
  // shortcut: names of plants long gone stay in here, a few bytes each; prune if a session ever works 100,000 tiles
  const from = useSharedValue<Record<string, number>>({})
  const picture = useDerivedValue(() =>
    createPicture((c) => {
      'worklet'
      drawLive(
        c,
        Array.isArray(items) ? items : items.value,
        // the very first pass runs on the JS thread, where a shared value is frozen
        Object.isFrozen(from.value) ? {} : from.value,
        clock.value,
        camera.x.value,
        camera.y.value,
      )
    }),
  )
  return <Picture picture={picture} />
}

/** Things that stand still, drawn once. Neighbors with the same image go out in one call. */
export function stillPicture(list: { x: number; y: number; sprite: Sprite }[]): SkPicture {
  return createPicture((c) => {
    const paint = Skia.Paint(),
      sampling = { filter: FilterMode.Linear, mipmap: MipmapMode.None }
    for (let i = 0; i < list.length;) {
      const { image, w, iw, ih } = list[i].sprite,
        rects = [],
        places = []
      for (; i < list.length && list[i].sprite.image === image; i++) {
        const { x, y, sprite } = list[i]
        rects.push(Skia.XYWHRect(0, 0, iw, ih))
        places.push(Skia.RSXform(w / iw, 0, x + sprite.x, y + sprite.y))
      }
      c.drawAtlas(image, rects, places, paint, BlendMode.SrcOver, undefined, sampling)
    }
  })
}
