import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { oc } from '../../theme/onboarding'

const LEAVES = 16

function Leaf({ i }: { i: number }) {
  const u = useDesignScale()
  const p = useSharedValue(0)
  const dx = (i % 2 ? 1 : -1) * (20 + i * 3)
  useEffect(() => {
    p.set(
      withDelay(
        (i % 7) * 300,
        withRepeat(withTiming(1, { duration: 2600 + (i % 5) * 500, easing: Easing.linear }), -1),
      ),
    )
  }, [i, p])
  const anim = useAnimatedStyle(() => ({
    transform: [
      { translateX: p.get() * dx * u },
      { translateY: p.get() * 700 * u },
      { rotate: `${p.get() * 540}deg` },
    ],
  }))
  return (
    <Animated.View
      style={[{ position: 'absolute', top: -30 * u, left: ((i * 37) % 290) * u }, anim]}
    >
      <Svg width={14 * u} height={14 * u} viewBox="0 0 24 24">
        <Path d="M12 20C6 18 4 12 4 6c7 0 10 4 8 14z" fill={oc.confetti[i % 5]} />
      </Svg>
    </Animated.View>
  )
}

/** Falling leaves. Nothing at all with reduce-motion on. */
export function Confetti() {
  const reduce = useReducedMotion()
  if (reduce) return null
  return (
    <View
      testID="confetti"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      pointerEvents="none"
    >
      {Array.from({ length: LEAVES }, (_, i) => (
        <Leaf key={i} i={i} />
      ))}
    </View>
  )
}
