import { memo, useEffect } from 'react'
import { PixelRatio } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { Group, Picture } from '@shopify/react-native-skia'
import type { Stage } from '../stage'
import { useFarm } from '../store'
import { Moving } from './field/live'
import { playMoves, useMoves } from './field/moves'
import { layersOf, type Layer } from './field/rows'
import { Square } from './field/Square'

/** Soil, crops, debris and placed pieces, one group per row, and the square under the tool. */
export function Field({ stage }: { stage: Stage }) {
  const farm = useFarm()
  const rest = useReducedMotion()
  useMoves()
  useEffect(() => (rest ? undefined : playMoves()), [rest])
  return (
    <>
      {layersOf(farm, stage.u * PixelRatio.get(), rest).map((layer) => (
        <Row key={layer.z} layer={layer} />
      ))}
      <Square />
    </>
  )
}

const Row = memo(function Row({ layer: { z, still, live } }: { layer: Layer }) {
  return (
    <Group zIndex={z}>
      {still && <Picture picture={still} />}
      {live.length > 0 && <Moving items={live} />}
    </Group>
  )
})
