/** Coins and goods on their way across the shop. */
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { ArtImage } from '../parts/ArtImage'
import { useStage } from '../stage'
import type { Point } from './kit'

export type Flight = {
  id: number
  svg: string
  size: number
  from: Point
  to: Point
  delay: number
}

export function Flights({ items, land }: { items: Flight[]; land: (id: number) => void }) {
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {items.map((f) => (
        <One key={f.id} {...f} land={land} />
      ))}
    </View>
  )
}

function One({ id, svg, size, from, to, delay, land }: Flight & { land: (id: number) => void }) {
  const { u } = useStage()
  const t = useSharedValue(0)
  useEffect(() => {
    t.value = withDelay(
      delay,
      withTiming(1, { duration: 480, easing: Easing.bezier(0.45, 0.05, 0.55, 0.95) }, (ok) => {
        if (ok) scheduleOnRN(land, id)
      }),
    )
  }, [t, delay, land, id])
  const half = (size * u) / 2
  const top = Math.min(from.y, to.y) - 40 * u
  const style = useAnimatedStyle(() => {
    const k = t.value,
      v = 1 - k
    return {
      opacity: k > 0 ? 1 : 0,
      transform: [
        { translateX: v * v * from.x + v * k * (from.x + to.x) + k * k * to.x - half },
        { translateY: v * v * from.y + 2 * v * k * top + k * k * to.y - half },
      ],
    }
  })
  return (
    <Animated.View testID="flight" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <ArtImage svg={svg} size={size} />
    </Animated.View>
  )
}
