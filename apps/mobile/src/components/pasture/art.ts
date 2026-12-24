/** The art kit for this app: every drawing is parsed, compiled, recorded and baked once. */
import { PixelRatio } from 'react-native'
import { Skia, createPicture, type SkPicture } from '@shopify/react-native-skia'
import { compile, drawArt, parseArt, type Clip, type Compiled } from '@biblemates/pasture'
import clips from '@biblemates/pasture/clips'

const compiled = new Map<object, Compiled>()
const pictures = new Map<Compiled, SkPicture>()
const baked = new Map<string, Baked>()

/** Ready for `drawArt`. */
export function drawing(svg: string): Compiled {
  const art = parseArt(svg)
  let a = compiled.get(art)
  if (!a) compiled.set(art, (a = compile(Skia, art)))
  return a
}
/** One moment of motion by key; undefined for things that stand still. */
export const clip = (key?: string) =>
  key ? (clips as unknown as Record<string, Clip | undefined>)[key] : undefined

/** A still drawing for the world's canvas, at 0,0 in its own size. */
export function still(svg: string): SkPicture {
  const a = drawing(svg)
  let p = pictures.get(a)
  if (!p) pictures.set(a, (p = createPicture((c) => drawArt(Skia, c, a), a.ink)))
  return p
}

export type Baked = { uri: string; x: number; y: number; width: number; height: number }
/** A PNG at device scale, `width` points wide, with where it sits around the drawing's own box. */
// shortcut: never forgotten, a few hundred small icons at most; drop the oldest if the shops show it in memory
export function bake(svg: string, width: number): Baked {
  const a = drawing(svg),
    k = width / a.w,
    px = k * PixelRatio.get(),
    id = `${width}|${svg.replace(/\b(pc|can)\d+(?=["\)])/g, '$1')}`
  const hit = baked.get(id)
  if (hit) return hit
  const w = Math.ceil(a.ink.width * px) + 2,
    h = Math.ceil(a.ink.height * px) + 2
  const s = Skia.Surface.Make(w, h)
  if (!s) throw new Error(`cannot bake a drawing of ${w} x ${h}`)
  const c = s.getCanvas()
  c.translate(1, 1)
  c.scale(px, px)
  c.translate(-a.ink.x, -a.ink.y)
  drawArt(Skia, c, a)
  s.flush()
  const at = 1 / PixelRatio.get()
  const out = {
    uri: `data:image/png;base64,${s.makeImageSnapshot().encodeToBase64()}`,
    x: a.ink.x * k - at,
    y: a.ink.y * k - at,
    width: w * at,
    height: h * at,
  }
  baked.set(id, out)
  return out
}
