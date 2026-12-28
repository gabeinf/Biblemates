import { useEffect, type ReactNode } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useDesignScale } from '../../hooks/use-design-scale'
import { barFill } from '../../lib/bar-fill'
import { sc } from '../../theme/study'
import { ss } from '../../theme/session'
import { EASE_OUT, Txt } from '../quests/parts'

/** `user-select: none` for tappable things (react-native-web only; a style type does not list it). A selection that starts under the finger cancels the press on web. */
export const WEB_NO_SELECT = { userSelect: 'none' } as object

/** A white face with the reference's hard drop shadow (`0 Npx 0`): a plate drawn `lift` below, behind it. Sizes by its content. */
export function Plate({
  radius,
  bg = ss.white,
  edge = ss.shadow,
  lift,
  fill,
  style,
  children,
  ...rest
}: {
  radius: number
  bg?: string
  edge?: string
  lift: number
  /** As high as its parent. */
  fill?: boolean
  style?: StyleProp<ViewStyle>
  children?: ReactNode
  testID?: string
}) {
  const u = useDesignScale()
  return (
    <View style={[fill && { flex: 1 }, style]} {...rest}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: lift * u,
          bottom: -lift * u,
          borderRadius: radius * u,
          backgroundColor: edge,
        }}
      />
      <View
        style={[
          { borderRadius: radius * u, backgroundColor: bg, overflow: 'hidden' },
          fill && { flex: 1 },
        ]}
      >
        {children}
      </View>
    </View>
  )
}

/** The big green button of the dock (`.gbtn`): gray until the step is ready. A gray button is disabled, not just gray. */
export function DockButton({
  label,
  ready,
  onPress,
  testID,
}: {
  label: string
  ready: boolean
  onPress: () => void
  testID?: string
}) {
  const u = useDesignScale()
  const bg = ready ? sc.green : ss.offBg
  return (
    <View style={{ height: 46 * u }}>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 3 * u,
          height: 46 * u,
          borderRadius: 14 * u,
          backgroundColor: ready ? sc.greenEdge : ss.offEdge,
        }}
      />
      <Pressable
        testID={testID}
        onPress={onPress}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !ready }}
        accessibilityHint={ready ? undefined : 'Finish this step first'}
        style={({ pressed }) => [
          {
            height: 46 * u,
            borderRadius: 14 * u,
            backgroundColor: bg,
            alignItems: 'center',
            justifyContent: 'center',
            ...WEB_NO_SELECT,
          },
          ready && pressed && { transform: [{ translateY: 2 * u }] },
        ]}
      >
        <Txt size={13} weight={700} color={ready ? ss.white : ss.offInk}>
          {label}
        </Txt>
      </Pressable>
    </View>
  )
}

/** A text link with a 44 pt tap target (the "Tap instead" and "Remind me later" links). */
export function TextLink({
  label,
  onPress,
  size,
  color,
  testID,
  opacity = 1,
  underline = true,
  slop = { x: 24, y: 12 },
}: {
  /** How far around the words a finger still hits, in reference px: at most half the way to a neighbour. */
  slop?: { x: number; y: number }
  label: string
  onPress: () => void
  size: number
  color: string
  testID?: string
  opacity?: number
  underline?: boolean
}) {
  const u = useDesignScale()
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={label}
      hitSlop={{ top: slop.y * u, bottom: slop.y * u, left: slop.x * u, right: slop.x * u }}
      style={{
        minHeight: 24 * u,
        alignItems: 'center',
        justifyContent: 'center',
        opacity,
        ...WEB_NO_SELECT,
      }}
    >
      <Txt
        size={size}
        weight={600}
        color={color}
        style={{ textDecorationLine: underline ? 'underline' : 'none' }}
      >
        {label}
      </Txt>
    </Pressable>
  )
}

/** A filled pip. The newest one fills from the left in 250 ms; none with reduce-motion. */
function PipFill({ newest, color }: { newest: boolean; color: string }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const p = useSharedValue(newest && !reduce ? 0 : 1)
  useEffect(() => {
    p.set(newest && !reduce ? withTiming(1, { duration: 250, easing: EASE_OUT }) : 1)
  }, [newest, reduce, p])
  const fill = useAnimatedStyle(() => barFill(p.get(), 8 * u))
  return (
    <Animated.View
      testID="pip-fill"
      style={[
        { backgroundColor: color, borderBottomWidth: 2 * u, borderBottomColor: ss.pipEdge },
        fill,
      ]}
    />
  )
}

/** The step pips: at step k of n, bars 1 to k are full in the script color and the rest are empty. */
export function Pips({ i, total, color }: { i: number; total: number; color: string }) {
  const u = useDesignScale()
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${i + 1} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: i + 1 }}
      style={{ flexDirection: 'row', gap: 4 * u, height: 8 * u }}
    >
      {Array.from({ length: total }, (_, k) => (
        <View
          key={k}
          testID={k < i ? 'pip-done' : k === i ? 'pip-current' : 'pip-todo'}
          style={{ flex: 1, borderRadius: 9 * u, overflow: 'hidden', backgroundColor: ss.track }}
        >
          {k <= i && <PipFill newest={k === i} color={color} />}
        </View>
      ))}
    </View>
  )
}

/** Pops its child in (scale .9 to 1, fade) each time `token` changes: the sheep's new line. Off with reduce-motion. */
export function Pop({ token, children }: { token: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  const p = useSharedValue(1)
  useEffect(() => {
    if (reduce) return
    p.set(0)
    p.set(withTiming(1, { duration: 350, easing: EASE_OUT }))
  }, [token, reduce, p])
  const anim = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ scale: 0.9 + 0.1 * p.get() }],
  }))
  return <Animated.View style={anim}>{children}</Animated.View>
}
