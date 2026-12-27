import { useEffect, type ReactNode } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import Svg, { Path } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { tintHex, type SheepTint } from '../../lib/sheep-tint'
import { cc } from '../../theme/circle'
import { EASE_OUT, Txt } from '../quests/parts'
import { MenuBars } from '../today/icons'

const hexOf = (c: string) => c.slice(1)
/** A palette color through a tint (the lab grays the unlit flame with a CSS filter). */
const tinted = (c: string, tint: SheepTint) => (tint.length ? `#${tintHex(hexOf(c), tint)}` : c)

/** The flame icon of the fire card and pips; `lit` false draws it grayed (the pips use opacity .25 + grayscale). */
export function FlameIcon({ size, lit = true }: { size: number; lit?: boolean }) {
  const outer = lit ? cc.flameOuter : tinted(cc.flameOuter, [{ grayscale: 1 }])
  const core = lit ? cc.flameCore : tinted(cc.flameCore, [{ grayscale: 1 }])
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d="M12 2c1 4 6 6.5 6 12a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6 .3 1.8 1 2.8 2 3.2C11 8.5 10.5 5 12 2z"
        fill={outer}
      />
      <Path
        d="M12 12c.8 2 3 3 3 5.2a3 3 0 0 1-6 0c0-1.5 1-2.5 1.8-3.5.4.8.8 1 1.2 1-.2-1 0-1.8 0-2.7z"
        fill={core}
      />
    </Svg>
  )
}

export const Tick = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
    <Path
      d="M5 12.5l4.5 4.5L19 7"
      stroke={cc.white}
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

/** Faces of a PlateButton: the thing to do, and the quieter one. */
export const GREEN = { face: cc.pray, edge: cc.prayEdge, color: cc.white } as const
export const QUIET = { face: cc.prayDone, edge: cc.prayDoneEdge, color: cc.prayDoneText } as const

/** The way to Settings, at the top left of the Circle tab, with a circle and without. */
export function MenuButton({ color }: { color?: string }) {
  const u = useDesignScale()
  const router = useRouter()
  return (
    <Pressable
      testID="menu"
      onPress={() => router.navigate('/profile')}
      hitSlop={12 * u}
      accessibilityRole="button"
      accessibilityLabel="Menu"
      style={{ alignSelf: 'flex-start' }}
    >
      <MenuBars width={23 * u} height={17 * u} color={color} />
    </Pressable>
  )
}

/**
 * The card buttons: `height` 28, horizontal padding 14, radius 10, with the hard drop shadow (`0 3px 0`) as a plate
 * drawn 3 below. Width follows the label. Pressed it sinks 2.
 */
export function PlateButton({
  label,
  face,
  edge,
  color,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  testID,
  style,
  fit,
}: {
  label: string
  /** With a width in `style`: the label shrinks into it instead of growing past it. */
  fit?: boolean
  face: string
  edge: string
  color: string
  disabled?: boolean
  /** When the label alone does not say it. */
  accessibilityLabel?: string
  accessibilityHint?: string
  onPress: () => void
  testID?: string
  style?: StyleProp<ViewStyle>
}) {
  const u = useDesignScale()
  return (
    <View testID={testID} style={[{ height: 28 * u }, style]}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 3 * u,
          height: 28 * u,
          borderRadius: 10 * u,
          backgroundColor: edge,
        }}
      />
      <Pressable
        onPress={onPress}
        disabled={disabled}
        hitSlop={{ top: 8, bottom: 8 }} // 28 is 35 pt on the smallest phone: 44 to the finger
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: !!disabled }}
        style={({ pressed }) => [
          {
            height: 28 * u,
            paddingHorizontal: 14 * u,
            borderRadius: 10 * u,
            backgroundColor: face,
            alignItems: 'center',
            justifyContent: 'center',
          },
          pressed && !disabled && { transform: [{ translateY: 2 * u }] },
        ]}
      >
        <Txt size={10.5} weight={600} color={color} numberOfLines={1} fit={fit}>
          {label}
        </Txt>
      </Pressable>
    </View>
  )
}

/** The dark pill toast under the title: fades and rises in 300 ms, and the screen hides it after 2.2 s. */
export function CircleToast({ text, y = 222 }: { text: string | null; y?: number }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const p = useSharedValue(0)
  useEffect(() => {
    p.value = withTiming(text ? 1 : 0, { duration: reduce ? 0 : 300, easing: EASE_OUT })
  }, [text, reduce, p])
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
        top: y * u,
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
            backgroundColor: cc.toast,
            borderRadius: 99,
            paddingVertical: 5 * u,
            paddingHorizontal: 12 * u,
          },
          anim,
        ]}
      >
        <Txt size={10} weight={600} color={cc.white} numberOfLines={1}>
          {text ?? ' '}
        </Txt>
      </Animated.View>
    </View>
  )
}

/** A white card with the reference's hard 2 px shadow, 275 wide with the panel's 12 px side margin. */
export function CardShell({
  height,
  radius = 14,
  testID,
  children,
}: {
  /** Without one the card is as tall as its content. */
  height?: number
  radius?: number
  testID?: string
  children: ReactNode
}) {
  const u = useDesignScale()
  const h = height === undefined ? undefined : height * u
  return (
    <View
      testID={testID}
      style={{
        marginLeft: 12 * u,
        width: 275 * u,
        height: h,
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 2 * u,
          bottom: -2 * u,
          width: 275 * u,
          borderRadius: radius * u,
          backgroundColor: cc.cardEdge,
        }}
      />
      <View
        style={{
          width: 275 * u,
          height: h,
          borderRadius: radius * u,
          backgroundColor: cc.white,
        }}
      >
        {children}
      </View>
    </View>
  )
}

/** Quiet blocks where the words and pictures of a card go: x, y, width, height, radius, color. */
const Blocks = ({ at }: { at: [number, number, number, number, number, string][] }) => {
  const u = useDesignScale()
  return at.map(([x, y, w, h, r, color], i) => (
    <View
      key={i}
      style={{
        position: 'absolute',
        left: x * u,
        top: y * u,
        width: w * u,
        height: h * u,
        borderRadius: r * u,
        backgroundColor: color,
      }}
    />
  ))
}

/** The wall card's place while tonight is not known (WallCards.tsx). */
export function WallPlace() {
  const u = useDesignScale()
  return (
    <View style={{ marginTop: 8 * u }}>
      <CardShell testID="wall-waiting" height={92}>
        <Blocks
          at={[
            [12, 12, 72, 9, 9, cc.panel],
            [12, 31, 236, 7, 7, cc.panel],
            [12, 44, 168, 7, 7, cc.panel],
            [12, 66, 90, 14, 7, cc.panel],
          ]}
        />
      </CardShell>
    </View>
  )
}

/**
 * The fire card and the members row while tonight is not known (`error` false): their places, without words or heads (how
 * many there are is not known either). `error`: it could not be loaded.
 */
export function CircleStatus({
  error,
  gap = 10,
  onRetry,
}: {
  error: boolean
  /** Reference px above the members row. */
  gap?: number
  onRetry: () => void
}) {
  const u = useDesignScale()
  if (!error)
    return (
      <View
        testID="circle-loading"
        accessible
        accessibilityLabel="Loading tonight’s fire"
        accessibilityRole="progressbar"
      >
        <CardShell height={52} radius={13}>
          {/* the flame's tile, the title and the subtitle of FireCard */}
          <Blocks
            at={[
              [10, 9, 34, 34, 11, cc.flameTile],
              [54, 12, 84, 9, 9, cc.panel],
              [54, 29, 116, 7, 7, cc.panel],
            ]}
          />
        </CardShell>
        <View style={{ height: 56 * u, marginTop: gap * u }}>
          <Blocks at={[[39.5, 0, 220, 36, 18, cc.cardEdge]]} />
        </View>
      </View>
    )
  return (
    <CardShell testID="circle-error" height={96} radius={13}>
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 14 * u, gap: 4 * u }}>
        <Txt size={11.5} weight={700} color={cc.title}>
          The fire isn’t loading
        </Txt>
        <Txt size={10} weight={500} color={cc.muted} lineHeight={13}>
          We couldn’t load tonight’s fire just now.
        </Txt>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={onRetry}
          hitSlop={8 * u}
          style={{ alignSelf: 'flex-start', marginTop: 4 * u }}
        >
          <Txt size={11} weight={700} color={cc.pray}>
            Try again
          </Txt>
        </Pressable>
      </View>
    </CardShell>
  )
}
