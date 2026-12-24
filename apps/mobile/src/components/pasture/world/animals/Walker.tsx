/** One animal in the canvas: its clip, the walk between tiles, the hop of a hello and the rising z's. */
import { memo, useMemo } from 'react'
import { PixelRatio } from 'react-native'
import { useDerivedValue, type SharedValue } from 'react-native-reanimated'
import {
  BlurStyle,
  createPicture,
  Group,
  Picture,
  Skia,
  type SkFont,
} from '@shopify/react-native-skia'
import { bezier, PA } from '@biblemates/pasture'
import { animalColors as ac } from '../../../../theme/pasture/animals'
import { clip as clipOf, drawing } from '../../art'
import { Z } from '../../stage'
import { camera, clock } from '../../store'
import { drawLive, type Live } from '../field/live'
import { pieces } from '../field/sprites'
import type { Mode, Walk, Walker as Animal } from './herd'

const HOP_MS = 300
/** One z every third of this. */
const Z_MS = 4200

type Props = {
  walk: Animal['walk']
  mode: Mode
  flip: boolean
  row: number
  kind: Animal['kind']
  id: string
  svg: () => string
  w: number
  h: number
  u: number
  rest: boolean
  font: SkFont | null
  /** Keeps neighbors out of step. */
  lag: number
}

export const Walker = memo(function Walker(props: Props) {
  const { walk, mode, flip, row, kind, id, svg, w, h, u, rest, font, lag } = props
  const art = useMemo(() => {
    const name = `walker/${id}/${mode}`
    // asleep, Barnaby lies down: another drawing
    const source = kind === 'barnaby' && mode === 'zz' ? PA.miniZ : svg
    const a = drawing(source()),
      k = Math.min(w / a.w, h / a.h)
    const item: Live = {
      id: name,
      x: 0,
      y: 0,
      clip: clipOf(name),
      parts: pieces(name, source, name, u * PixelRatio.get() * k),
    }
    return { item, k, left: (w - a.w * k) / 2, top: (h - a.h * k) / 2 }
  }, [id, mode, kind, svg, w, h, u])
  return (
    <Group zIndex={Z.row(row) + 1}>
      <Body
        walk={walk}
        art={art}
        flip={flip}
        w={w}
        z={mode === 'zz' ? font : null}
        zx={kind === 'barnaby' ? 1 : w - 7}
        zy={kind === 'barnaby' ? 13 : 7}
        rest={rest}
        lag={lag}
      />
    </Group>
  )
})

function Body({
  walk,
  art: { item, k, left, top },
  flip,
  w,
  z,
  zx,
  zy,
  rest,
  lag,
}: {
  walk: SharedValue<Walk>
  art: { item: Live; k: number; left: number; top: number }
  flip: boolean
  w: number
  z: SkFont | null
  zx: number
  zy: number
  rest: boolean
  lag: number
}) {
  // changes only when it crosses an edge, so panning alone redraws nothing
  const seen = useDerivedValue(() => {
    const x = walk.value.x,
      x0 = walk.value.x0,
      left = camera.x.value
    return Math.max(x, x0) > left - 60 && Math.min(x, x0) < left + 330
  })
  const picture = useDerivedValue(() => {
    const now = clock.value,
      s = walk.value,
      t = s.ms ? Math.max(0, Math.min(1, (now - s.t0) / s.ms)) : 1,
      x = s.x0 + (s.x - s.x0) * t,
      jump = (now - s.hop) / HOP_MS,
      y = s.y0 + (s.y - s.y0) * t - (jump > 0 && jump < 1 ? Math.sin(jump * Math.PI) * 6 : 0),
      shown = seen.value
    return createPicture((c) => {
      'worklet'
      if (!shown) return
      c.save()
      c.translate(x, y)
      c.save()
      if (flip) {
        c.translate(w, 0)
        c.scale(-1, 1)
      }
      c.translate(left, top)
      c.scale(k, k)
      drawLive(c, [item], { [item.id]: -lag }, now, 0, 0)
      c.restore()
      if (z) {
        const paint = Skia.Paint(),
          glow = Skia.Paint()
        glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 1, true))
        for (let i = 0; i < (rest ? 1 : 3); i++) {
          const since = now + lag - i * (Z_MS / 3),
            f = rest ? 0 : (((since % Z_MS) + Z_MS) % Z_MS) / Z_MS,
            early = f < 0.25,
            e = bezier(0, 0, 0.58, 1, early ? f / 0.25 : (f - 0.25) / 0.75),
            alpha = rest ? 0.8 : early ? e * 0.95 : 0.95 * (1 - e),
            dx = rest ? 3 : early ? e * 2.25 : 2.25 + e * 6.75,
            dy = rest ? -6 : early ? 3 - e * 8 : -5 - e * 12,
            size = rest ? 1 : early ? 0.7 + e * 0.16 : 0.86 + e * 0.49
          c.save()
          c.translate(zx + dx, zy + dy)
          c.scale(size, size)
          glow.setColor(Skia.Color(ac.zGlow))
          glow.setAlphaf(alpha * 0.53)
          c.drawText('z', 0, 0, glow, z)
          paint.setColor(Skia.Color(ac.z))
          paint.setAlphaf(alpha)
          c.drawText('z', 0, 0, paint, z)
          c.restore()
        }
      }
      c.restore()
    })
  }, [item, k, left, top, flip, w, z, zx, zy, rest, lag])
  return <Picture picture={picture} />
}
