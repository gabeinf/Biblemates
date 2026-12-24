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
import { closeSheet } from '../store'
import { ArtImage } from './ArtImage'

const RISE = {
  duration: 420,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.System,
}

/**
 * A panel from the bottom over a dim world. Render it always and move `open`: it slides both ways and keeps its content
 * until it is gone. `height` in design px, never taller than the space under the status bar.
 */
export function Sheet({
  open,
  height,
  label,
  color = sc.sheet,
  onClose = closeSheet,
  children,
}: {
  open: boolean
  height: number
  /** What a screen reader calls it. */
  label: string
  color?: string
  onClose?: () => void
  children: ReactNode
}) {
  const { u, ...stage } = useStage()
  const tall = Math.min(height, stage.height - stage.top - 22) * u
  const [there, setThere] = useState(open)
  if (open && !there) setThere(true)
  const up = useSharedValue(0)
  useEffect(() => {
    up.value = withTiming(open ? 1 : 0, RISE, (done) => {
      if (done && !open) scheduleOnRN(setThere, false)
    })
  }, [open, up])
  const dim = useAnimatedStyle(() => ({ opacity: up.value * 0.45 }))
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - up.value) * tall * 1.02 }],
  }))
  if (!there) return null
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityViewIsModal={open}
      onAccessibilityEscape={onClose}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: sc.dim }, dim]}>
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
            backgroundColor: sc.grab,
          }}
        />
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={10 * u}
          style={{
            position: 'absolute',
            right: 12 * u,
            top: 14 * u,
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
