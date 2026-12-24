import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { CLOSE_ICON, stageColors as sc } from '../../../theme/pasture/stage'
import { useStage } from '../stage'
import { close } from '../store'
import { ArtImage } from './ArtImage'

const RISE = {
  duration: 420,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.System,
}

const CLOSE_AT = { right: 12, top: 14 }
const closeIt = () => close('sheet')

/**
 * A panel from the bottom over a dim world. Render it always and move `open`: it slides both ways and keeps its content
 * until it is gone. All sizes in design px. The bag and the shops have a `light` handle on their colored headers.
 */
export function Sheet({
  open,
  height,
  label,
  color = sc.sheet,
  light,
  dim: dims = true,
  covered,
  gap = 22,
  closeAt = CLOSE_AT,
  onClose = closeIt,
  children,
}: {
  open: boolean
  height: number
  /** What a screen reader calls it. */
  label: string
  color?: string
  /** A white handle, for a dark or colored top. */
  light?: boolean
  /** False for a panel over a sheet that has dimmed the world already. A tap outside still closes it. */
  dim?: boolean
  /** A panel of its own lies over this one: a screen reader reads only that. */
  covered?: boolean
  /** What stays free under the status bar when the phone is too short for `height`. */
  gap?: number
  /** The close button, from the right and the top. */
  closeAt?: { right: number; top: number }
  onClose?: () => void
  children: ReactNode
}) {
  const { u, ...stage } = useStage()
  const tall = Math.min(height, stage.height - stage.top - gap) * u
  const [there, setThere] = useState(open)
  if (open && !there) setThere(true)
  const up = useSharedValue(0)
  useEffect(() => {
    up.value = withTiming(open ? 1 : 0, RISE, (done) => {
      if (done && !open) scheduleOnRN(setThere, false)
    })
  }, [open, up])
  const dim = useAnimatedStyle(() => ({ opacity: dims ? up.value * 0.45 : 1 }))
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - up.value) * tall * 1.02 }],
  }))
  if (!there) return null
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityViewIsModal={open && !covered}
      accessibilityElementsHidden={covered}
      importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
      onAccessibilityEscape={onClose}
    >
      {/* clear, never opacity 0: iOS would pass the tap through it */}
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: dims ? sc.dim : 'transparent' }, dim]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessible={false}
          testID="sheet-dim"
        />
      </Animated.View>
      <Animated.View
        role="dialog"
        accessibilityLabel={label}
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: tall,
            borderTopLeftRadius: 22 * u,
            borderTopRightRadius: 22 * u,
            overflow: 'hidden',
            backgroundColor: color,
          },
          slide,
        ]}
      >
        {children}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            alignSelf: 'center',
            top: 7 * u,
            width: 36 * u,
            height: 4 * u,
            borderRadius: 2 * u,
            backgroundColor: light ? sc.grabLight : sc.grab,
          }}
        />
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={10 * u}
          style={{
            position: 'absolute',
            right: closeAt.right * u,
            top: closeAt.top * u,
            width: 28 * u,
            height: 28 * u,
            borderRadius: 14 * u,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: sc.white,
            boxShadow: `0 ${2 * u}px 0 ${sc.closeEdge}`,
          }}
        >
          <ArtImage svg={CLOSE_ICON} />
        </Pressable>
      </Animated.View>
    </View>
  )
}
