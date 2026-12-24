import { useMemo } from 'react'
import { useDerivedValue, type SharedValue } from 'react-native-reanimated'
import { createPicture, Group, Path, Picture, Skia, vec } from '@shopify/react-native-skia'
import { drawArt, pose } from '@biblemates/pasture'
import { air as colors } from '../../../../theme/pasture/ground'
import { clip, drawing, still } from '../../art'
import { camera, clock } from '../../store'
import { building, rise, shake } from '../../sheets/raise'
import { alternate, filtered, keys, nightShop, sparklePath } from './air'
import { flat } from './land'
import type { Thing } from './town'

/** One thing on the land: recorded once, redrawn each frame only while it moves and is in view. */
export function Sprite({
  thing,
  reduce,
  pressed,
}: {
  thing: Thing
  reduce: boolean
  pressed: SharedValue<string>
}) {
  const { id, x, y, swing, closed, sparkle, part } = thing
  const art = drawing(thing.svg),
    plain = still(flat(thing.svg))
  const motion = useMemo(() => {
    const m = clip(thing.motion)
    // smoke is the only thing that fades; a shut shop has none
    return m && closed ? { ...m, an: m.an?.filter((t) => !t.p.endsWith('o')) } : m
  }, [thing.motion, closed])
  // a shut shop is darkened in a layer clipped to its box: full-screen ones are slow, and native drops one given bounds
  const night = useMemo(() => (closed ? filtered(...nightShop()) : undefined), [closed])
  const box = useMemo(() => ({ x: -20, y: -40, width: art.w + 40, height: art.h + 60 }), [art])
  const rest = useMemo(() => {
    if (!night) return plain
    return createPicture((c) => {
      c.clipRect(box, 1, false)
      c.saveLayer(night)
      c.drawPicture(plain)
      c.restore()
    }, box)
  }, [night, plain, box])

  const frame = useDerivedValue(() => {
    if (!motion || reduce || x + art.w < camera.x.value - 20 || x > camera.x.value + 320)
      return rest
    const ms = clock.value
    return createPicture((c) => {
      'worklet'
      if (night) {
        c.clipRect(box, 1, false)
        c.saveLayer(night)
      }
      drawArt(Skia, c, art, pose(motion, ms))
      if (night) c.restore()
    }, box)
  })
  const tilt = useDerivedValue(() => [
    {
      rotate: swing && !reduce ? ((alternate(clock.value, swing.ms) * 8 - 4) * Math.PI) / 180 : 0,
    },
  ])
  // a scale on the group: the picture is not recorded again
  const whole = part?.of ?? id
  const press = useDerivedValue(() => [{ scale: pressed.value === whole ? 0.97 : 1 }])
  // hammered on, then standing up from the ground (sheets/RebuildSheet)
  const raising = useDerivedValue(() => {
    if (building.value !== id) return []
    const up = rise.value
    return [{ translateX: shake.value }, { scaleX: 1.15 - 0.15 * up }, { scaleY: 0.3 + 0.7 * up }]
  })
  return (
    <Group zIndex={thing.order}>
      <Group origin={vec(x + art.w / 2, y + art.h * 0.95)} transform={raising}>
        <Group origin={swing && vec(swing.x, swing.y)} transform={tilt}>
          <Group
            origin={part ? vec(part.x, part.y) : vec(x + art.w / 2, y + art.h / 2)}
            transform={press}
          >
            <Group transform={[{ translateX: x }, { translateY: y }]}>
              <Picture picture={frame} />
            </Group>
          </Group>
          {sparkle && !reduce && <Sparkle x={x + art.w - 2.5} y={y + 2.5} />}
        </Group>
      </Group>
    </Group>
  )
}

function Sparkle({ x, y }: { x: number; y: number }) {
  const path = useMemo(() => sparklePath(), [])
  const f = useDerivedValue(() => keys((clock.value % 1800) / 1800, [0, 0.5, 1], [0, 1, 0]))
  const transform = useDerivedValue(() => [{ scale: 0.2 + 1.1 * f.value }])
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      <Group transform={transform} opacity={f}>
        <Path path={path} color={colors.sparkle} />
      </Group>
    </Group>
  )
}
