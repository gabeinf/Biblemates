import { useMemo } from 'react'
import { Group, LinearGradient, Path, Rect, Skia, vec } from '@shopify/react-native-skia'
import { GY } from '@biblemates/pasture'
import { stageColors as sc } from '../../../theme/pasture/stage'
import { WORLD, Z, type Stage } from '../stage'

/** Behind the world and not moved by the camera: sky, sun, stars, hills (which follow `camera.x` at 0.16 and 0.36). Card 3. */
export function Sky({ stage }: { stage: Stage }) {
  return (
    <Group>
      <Rect x={0} y={0} width={stage.width} height={stage.height}>
        <LinearGradient start={vec(0, 0)} end={vec(0, 200)} colors={[sc.skyTop, sc.skyLow]} />
      </Rect>
    </Group>
  )
}

/** Land, town, buildings, gates and what a tap on them opens (`onTap(20, …)`). Card 3. */
export function Ground({ stage }: { stage: Stage }) {
  // the lowest visible point is a phone's height under the camera
  const low = stage.height + stage.pan.max
  const marks = useMemo(() => {
    const p = Skia.PathBuilder.Make()
    for (let x = 0; x < WORLD; x += 224) p.addRect(Skia.XYWHRect(x, GY, 112, low - GY))
    return p.build()
  }, [low])
  return (
    <Group zIndex={Z.land}>
      <Rect x={0} y={192} width={WORLD + 72} height={low - 192} color={sc.grass} />
      <Path path={marks} color={sc.grassDark} opacity={0.35} />
    </Group>
  )
}

/** Over the world and not moved by the camera: the tint of the hour, lamp glows, weather. Card 3. */
export function Light(_: { stage: Stage }) {
  return null
}
