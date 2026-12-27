import { useEffect, type ReactNode } from 'react'
import { Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { rubik } from '../../../theme/pasture/stage'
import { hudColors as c } from '../../../theme/pasture/hud'
import { useStage } from '../stage'

/** Rubik at a design size. Scales with the phone's text size only a little: it lives on the world. */
export function Label({
  size,
  weight = 700,
  color = c.text,
  line,
  lines,
  style,
  children,
}: {
  size: number
  weight?: keyof typeof rubik
  color?: string
  line?: number
  lines?: number
  style?: StyleProp<TextStyle>
  children: ReactNode
}) {
  const { u } = useStage()
  return (
    <Text
      maxFontSizeMultiplier={1.2}
      numberOfLines={lines}
      style={[
        { fontFamily: rubik[weight], fontSize: size * u, color },
        line ? { lineHeight: line * u } : null,
        style,
      ]}
    >
      {children}
    </Text>
  )
}

/** Up and down by 3, to be noticed. Still with reduced motion. */
export function Bob({
  on = true,
  ms = 1000,
  style: box,
  children,
}: {
  on?: boolean
  ms?: number
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const { u } = useStage()
  const still = useReducedMotion()
  const y = useSharedValue(0)
  useEffect(() => {
    y.value =
      on && !still
        ? withRepeat(
            withSequence(
              withTiming(-3 * u, { duration: ms / 2 }),
              withTiming(0, { duration: ms / 2 }),
            ),
            -1,
          )
        : 0
  }, [on, still, ms, u, y])
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  return (
    <Animated.View pointerEvents="box-none" style={[box, style]}>
      {children}
    </Animated.View>
  )
}
