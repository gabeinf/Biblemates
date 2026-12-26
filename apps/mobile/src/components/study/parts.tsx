import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Modal,
  Pressable,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { barFill } from '../../lib/bar-fill'
import { useHold } from '../../lib/moments'
import { SeedIcon } from '../ui/SeedIcon'
import { Flame } from '../quests/icons'
import { Box, EASE_OUT, Slab, Txt, blank } from '../quests/parts'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

/** The green hard-shadow button (the lab's `.gbtn`), or its done state. Width and height in reference px. */
export function GreenButton({
  label,
  w,
  h,
  size = 10.5,
  done,
  onPress,
  testID,
  style,
  children,
}: {
  label: string
  w: number
  h: number
  size?: number
  done?: boolean
  onPress?: () => void
  testID?: string
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}) {
  return (
    <Slab
      testID={testID}
      w={w}
      h={h}
      radius={10}
      lift={3}
      bg={done ? sc.doneBtn : sc.green}
      edge={done ? sc.doneBtnEdge : sc.greenEdge}
      onPress={done ? () => undefined : onPress}
      // A done button is not dimmed (the reference draws it in full color): it just does nothing when pressed.
      label={label}
      style={style}
    >
      {children ?? (
        <Txt size={size} weight={600} color={done ? sc.doneText : qc.white}>
          {label}
        </Txt>
      )}
    </Slab>
  )
}

/** "+15 seeds": the gold pill with the seed packet. */
export function RewardPill({ text, iconAfter }: { text: string; iconAfter?: boolean }) {
  const u = useDesignScale()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3 * u,
        borderRadius: 99,
        backgroundColor: sc.reward,
        paddingVertical: 1 * u,
        paddingRight: 7 * u,
        paddingLeft: 6 * u,
        alignSelf: 'flex-start',
      }}
    >
      {!iconAfter && <SeedIcon size={10 * u} />}
      <Txt size={8.5} weight={700} color={sc.rewardText}>
        {text}
      </Txt>
      {iconAfter && <SeedIcon size={10 * u} />}
    </View>
  )
}

/** The progress bar: a pale track with the green to gold fill. `pct` is 0 to 100. */
export function Progress({
  w,
  h,
  pct,
  testID,
}: {
  w: number
  h: number
  pct: number
  testID?: string
}) {
  const u = useDesignScale()
  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      style={{
        width: w * u,
        height: h * u,
        borderRadius: 9 * u,
        backgroundColor: sc.track,
        overflow: 'hidden',
      }}
    >
      <LinearGradient
        testID={testID && `${testID}-fill`}
        colors={[qc.green, qc.gold]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={barFill(pct / 100, h * u)}
      />
    </View>
  )
}

/** The black pill at the top left: the streak and the seeds. */
export function StatChip({
  icon,
  value,
  label,
  testID,
}: {
  icon: 'flame' | 'seed'
  /** Undefined: not known yet. The chip keeps its place, unseen. Null: asking failed, so a dash. */
  value: number | null | undefined
  label: string
  testID?: string
}) {
  const u = useDesignScale()
  return (
    <View
      testID={testID}
      accessible={value !== undefined}
      accessibilityLabel={label}
      style={{
        opacity: value === undefined ? 0 : 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5 * u,
        backgroundColor: qc.chip,
        borderRadius: 99,
        paddingVertical: 3 * u,
        paddingHorizontal: 10 * u,
      }}
    >
      {icon === 'flame' ? <Flame size={13 * u} /> : <SeedIcon size={13 * u} />}
      <Txt size={10} weight={700} color={qc.white} numberOfLines={1}>
        {value === null ? '–' : (value ?? blank(2))}
      </Txt>
    </View>
  )
}

/** A toast that shows for 2.2 s. `show(text)` replaces whatever is on screen; the text stays while it fades out. */
export function useToast() {
  const [state, setState] = useState({ text: ' ', visible: false })
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const show = useCallback((text: string) => {
    clearTimeout(timer.current)
    setState({ text, visible: true })
    timer.current = setTimeout(() => setState((s) => ({ ...s, visible: false })), 2200)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return { text: state.text, visible: state.visible, show }
}

/** The dark pill toast: fades and rises in 300 ms (reference `.tst`). */
export function Toast({
  text,
  visible,
  top = 212,
}: {
  text: string
  visible: boolean
  top?: number
}) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const p = useSharedValue(0)
  useEffect(() => {
    p.value = withTiming(visible ? 1 : 0, { duration: reduce ? 0 : 300, easing: EASE_OUT })
  }, [visible, reduce, p])
  const anim = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 8 * u }],
  }))
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: top * u,
        alignItems: 'center',
        zIndex: 6,
      }}
    >
      <Animated.View
        testID="toast"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          {
            backgroundColor: sc.toast,
            borderRadius: 99,
            paddingVertical: 5 * u,
            minHeight: 22 * u,
            justifyContent: 'center',
            paddingHorizontal: 12 * u,
          },
          anim,
        ]}
      >
        <Txt size={10} weight={600} color={qc.white} numberOfLines={2} style={{ textAlign: 'center' }}>
          {text}
        </Txt>
      </Animated.View>
    </View>
  )
}

/**
 * A bottom sheet over a scrim: cream, 18 radius, drag handle. Slides up in 320 ms, scrim fades in 250 ms.
 * Stays mounted until the slide-out ends. For sheets without a text field; a field needs the keyboard-aware overlay.
 */
export function BottomSheet({
  visible,
  onClose,
  height,
  label,
  testID,
  children,
}: {
  visible: boolean
  onClose: () => void
  /** Reference px. */
  height: number
  label: string
  testID?: string
  children: ReactNode
}) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const { height: screenH } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const [mounted, setMounted] = useState(visible)
  const p = useSharedValue(0)
  const h = Math.min(height * u + insets.bottom, screenH * 0.9)
  useHold(mounted)
  if (visible && !mounted) setMounted(true) // mount for the slide-in (derived state, set during render)
  useEffect(() => {
    p.value = withTiming(visible ? 1 : 0, {
      duration: reduce ? 0 : visible ? 320 : 220,
      easing: EASE_OUT,
    })
    if (visible) return
    const t = setTimeout(() => setMounted(false), reduce ? 0 : 240) // after the slide-out
    return () => clearTimeout(t)
  }, [visible, reduce, p])
  const scrim = useAnimatedStyle(() => ({ opacity: p.value }))
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * h }] }))
  if (!mounted) return null
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View
        style={[
          { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: sc.scrim },
          scrim,
        ]}
      >
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View
        testID={testID}
        accessibilityViewIsModal
        accessibilityLabel={label}
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: h,
            borderTopLeftRadius: 18 * u,
            borderTopRightRadius: 18 * u,
            backgroundColor: sc.sheet,
          },
          sheet,
        ]}
      >
        <Box x={132.5} y={7} w={34} h={4} style={{ borderRadius: 9, backgroundColor: sc.handle }} />
        {children}
      </Animated.View>
    </Modal>
  )
}
