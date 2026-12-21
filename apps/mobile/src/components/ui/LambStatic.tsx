import { useImperativeHandle, type ReactNode, type Ref } from 'react'
import { Image, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import type { SheepMood } from '../../lib/rive-contract'
import type { SheepLook } from '../../lib/sheepLook'
import { tintFilter, type SheepTint } from '../../lib/sheep-tint'
import { motion } from '../../theme'
import { SheepAvatar } from '../SheepAvatar'

const art = {
  front: require('../../../assets/characters/lamb-front.png'),
  sideIdle: require('../../../assets/characters/lamb-side-idle.png'),
  sideWalk: require('../../../assets/characters/lamb-side-walk.png'),
}

export type LambHandle = { pet: () => void }
export type LambProps = {
  view: 'front' | 'side'
  walking?: boolean
  /** Imperative `pet()`. The native Rive sheep keeps the hop on this handle until the .riv takes a ViewModel. */
  petRef?: Ref<LambHandle>
  /** Sheep mood for the Rive sheep; the static art ignores it. */
  mood?: SheepMood
  /** The player's customised look (Rive sheep only; the static art ignores it). */
  look?: SheepLook
  /** Per-sheep tint: color properties on the Rive sheep, a CSS-style filter on the static art. */
  tint?: SheepTint
  /** Height in pt (width follows the art's aspect). */
  size?: number
  style?: StyleProp<ViewStyle>
  /** Replaces the static art (the native Rive sheep); the hop and a11y wrapper stay. */
  children?: ReactNode
}

/** Static lamb art (web, reduce-motion, side view, Rive failure) + a hop for `pet`. Stable props so Rive can swap the internals. */
export function LambStatic({
  view,
  walking,
  petRef,
  size = view === 'front' ? 200 : 96,
  style,
  tint,
  look,
  children,
}: LambProps) {
  const reduce = useReducedMotion()
  const y = useSharedValue(0)
  useImperativeHandle(petRef, () => ({
    pet: () => {
      if (reduce) return // reduce-motion: the static art only
      y.value = withSequence(
        withTiming(-12, { duration: motion.duration.small }),
        withSpring(0, motion.spring.reward),
      )
    },
  }))
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  const source = view === 'front' ? art.front : walking ? art.sideWalk : art.sideIdle
  return (
    <Animated.View
      style={[anim, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="A lamb"
    >
      {children ??
        (look && view === 'front' ? (
          <SheepAvatar look={look} size={size} />
        ) : (
        <Image
          source={source}
          style={[
            { height: size, width: view === 'front' ? size : size * 1.46 },
            tint ? { filter: tintFilter(tint) } : null,
          ]}
          resizeMode="contain"
        />
        ))}
    </Animated.View>
  )
}
