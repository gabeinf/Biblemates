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
import { sheepColors } from '../../theme/sheep'

// First frame of the same 400×480 Sheep artboard used by LambView.native.
const source = require('../../../assets/characters/woolly.png')
export const ARTBOARD_RATIO = 1.2

export type LambHandle = { pet: () => void }
export type LambProps = {
  view: 'front' | 'side'
  walking?: boolean
  /** Imperative `pet()`. The native Rive sheep keeps the hop on this handle until the .riv takes a ViewModel. */
  petRef?: Ref<LambHandle>
  /** Sheep mood for the Rive sheep; the static art ignores it. */
  mood?: SheepMood
  /**
   * Whose sheep it is: `default` (plain Woolly, the default) for mascots and headers, `mine` for the player's own, or a
   * given look. Rive sheep only: the static art is always plain Woolly.
   */
  look?: 'mine' | 'default' | SheepLook
  /** Per-sheep tint: color properties on the Rive sheep, a CSS-style filter on the static art. */
  tint?: SheepTint
  /** How much darker the sheep is, 0 to 1, for a night scene. Only the sheep: a view filter on iOS greys its whole box. */
  shade?: number
  /** Height in pt (width follows the art's aspect). */
  size?: number
  style?: StyleProp<ViewStyle>
  /** Replaces the static art (the native Rive sheep); the hop and a11y wrapper stay. */
  children?: ReactNode
}

/** Static lamb art (web, reduce-motion, side view, Rive failure) + a hop for `pet`. Stable props so Rive can swap the internals. */
export function LambStatic({
  view,
  petRef,
  size = view === 'front' ? 200 : 96,
  style,
  tint,
  shade,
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
  const box = {
    height: size * ARTBOARD_RATIO,
    width: size,
    marginTop: -size * (ARTBOARD_RATIO - 1),
  }
  return (
    <Animated.View
      style={[anim, view === 'side' && { width: size * 1.46, alignItems: 'center' }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="A lamb"
    >
      {children ?? (
        <>
          <Image
            source={source}
            fadeDuration={0}
            style={[box, tint ? { filter: tintFilter(tint) } : null]}
            resizeMode="contain"
          />
          {/* the sheep's own shape in black */}
          {!!shade && (
            <Image
              testID="lamb-shade"
              source={source}
              fadeDuration={0}
              style={[
                box,
                { position: 'absolute', top: 0, tintColor: sheepColors.shade, opacity: shade },
              ]}
              resizeMode="contain"
            />
          )}
        </>
      )}
    </Animated.View>
  )
}
