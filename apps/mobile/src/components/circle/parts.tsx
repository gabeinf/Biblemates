import { useEffect, type ReactNode } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Circle, Ellipse, Path } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { tintHex, type SheepTint } from '../../lib/sheep-tint'
import { cc } from '../../theme/circle'
import { EASE_OUT, Txt } from '../quests/parts'

const hexOf = (c: string) => c.slice(1)
/** A palette color through a sheep tint (the lab tints the head icon with a CSS filter). */
const tinted = (c: string, tint: SheepTint) => (tint.length ? `#${tintHex(hexOf(c), tint)}` : c)

/** The sheep-head icon (icons-and-nav.js `face`), `size` px tall and wide, tinted per member. */
export function SheepHead({ size, tint = [] }: { size: number; tint?: SheepTint }) {
  const ear = tinted(cc.headEar, tint)
  const face = tinted(cc.headFace, tint)
  const wool = tinted(cc.headWool, tint)
  const edge = tinted(cc.headWoolEdge, tint)
  const ink = tinted(cc.headInk, tint)
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Ellipse cx={3.5} cy={13} rx={3.5} ry={2.2} fill={ear} />
      <Ellipse cx={20.5} cy={13} rx={3.5} ry={2.2} fill={ear} />
      <Ellipse cx={12} cy={14} rx={8} ry={7.5} fill={face} />
      <Path
        d="M4 11C1 5 7 1 12 3c6-2 11 2 8 8-3-2-13-2-16 0z"
        fill={wool}
        stroke={edge}
        strokeWidth={1}
      />
      <Circle cx={9} cy={14} r={1.4} fill={ink} />
      <Circle cx={15} cy={14} r={1.4} fill={ink} />
      <Path
        d="M10.5 18q1.5 1.5 3 0"
        fill="none"
        stroke={ink}
        strokeWidth={1.2}
        strokeLinecap="round"
      />
    </Svg>
  )
}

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
}: {
  label: string
  face: string
  edge: string
  color: string
  disabled?: boolean
  accessibilityLabel: string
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
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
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
        <Txt size={10.5} weight={600} color={color} numberOfLines={1}>
          {label}
        </Txt>
      </Pressable>
    </View>
  )
}

/** The dark pill toast under the title: fades and rises in 300 ms, and the screen hides it after 2.2 s. */
export function CircleToast({ text }: { text: string | null }) {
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
        top: 222 * u,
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

/** A white card with the reference's hard 2 px shadow, at an absolute reference position. */
export function CardShell({
  top,
  height,
  radius = 14,
  testID,
  children,
}: {
  top: number
  height: number
  radius?: number
  testID?: string
  children: ReactNode
}) {
  const u = useDesignScale()
  return (
    <View
      testID={testID}
      style={{
        position: 'absolute',
        left: 12 * u,
        top: top * u,
        width: 275 * u,
        height: height * u,
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 2 * u,
          width: 275 * u,
          height: height * u,
          borderRadius: radius * u,
          backgroundColor: cc.cardEdge,
        }}
      />
      <View
        style={{
          width: 275 * u,
          height: height * u,
          borderRadius: radius * u,
          backgroundColor: cc.white,
        }}
      >
        {children}
      </View>
    </View>
  )
}

/** The panel's stand-in while tonight loads (`error` false) or failed (`error` true): the dusk scene stays, only the cards wait. */
export function CircleStatus({ error, onRetry }: { error: boolean; onRetry: () => void }) {
  const u = useDesignScale()
  if (!error)
    return (
      <View
        testID="circle-loading"
        accessibilityLabel="Loading your circle"
        accessibilityRole="progressbar"
      >
        <CardShell top={258} height={52} radius={13}>
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 14 * u }}>
            <Txt size={11.5} weight={700} color={cc.muted}>
              Gathering your circle…
            </Txt>
          </View>
        </CardShell>
      </View>
    )
  return (
    <CardShell testID="circle-error" top={258} height={96} radius={13}>
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 14 * u, gap: 4 * u }}>
        <Txt size={11.5} weight={700} color={cc.title}>
          Your circle isn’t loading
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
