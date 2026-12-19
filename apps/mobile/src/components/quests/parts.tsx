import { useEffect, type ReactNode } from 'react'
import {
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Text as SvgText } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import type { QuestIcon } from '../../lib/quests'
import { Book, Flame, Pray, Spark } from './icons'
import { qc } from '../../theme/quests'

/** Rubik, loaded by the Quests screen. Weights 500 / 600 / 700, plus 800 italic for the outlined title. */
export const rubik = {
  500: 'Rubik_500Medium',
  600: 'Rubik_600SemiBold',
  700: 'Rubik_700Bold',
  800: 'Rubik_800ExtraBold_Italic',
} as const

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
/** CSS `ease-in-out`, for the crate pulse. */
export const EASE_IN_OUT = Easing.bezier(0.42, 0, 0.58, 1)

/** Text sized in reference px. Capped so the absolute layout survives large system text (Round 3 audits this). */
export function Txt({
  size,
  weight = 600,
  color,
  style,
  ...rest
}: TextProps & {
  size: number
  weight?: keyof typeof rubik
  color: string
  style?: StyleProp<TextStyle>
}) {
  const u = useDesignScale()
  return (
    <Text
      maxFontSizeMultiplier={1.15}
      {...rest}
      style={[{ fontFamily: rubik[weight], fontSize: size * u, color }, style]}
    />
  )
}

/** A reference-px absolute box. Give `rise` (the stagger index) to fade and rise it in on mount. */
export function Box({
  x,
  y,
  w,
  h,
  rise,
  style,
  children,
}: {
  x?: number
  y?: number
  w?: number
  h?: number
  rise?: number
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}) {
  const u = useDesignScale()
  const pos: ViewStyle = {
    position: 'absolute',
    left: x == null ? undefined : x * u,
    top: y == null ? undefined : y * u,
    width: w == null ? undefined : w * u,
    height: h == null ? undefined : h * u,
  }
  if (rise != null)
    return (
      <Rise index={rise} style={[pos, style]}>
        {children}
      </Rise>
    )
  return <View style={[pos, style]}>{children}</View>
}

/**
 * A card or button face with the reference's hard drop shadow (`0 Npx 0 color`): a same-sized plate drawn `lift` below.
 * Pass `onPress` to make the face a button.
 */
export function Slab({
  w,
  h,
  radius,
  bg,
  edge,
  lift,
  style,
  onPress,
  disabled,
  label,
  hint,
  children,
}: {
  w: number
  h: number
  radius: number
  bg: string
  edge: string
  lift: number
  style?: StyleProp<ViewStyle>
  onPress?: () => void
  disabled?: boolean
  label?: string
  hint?: string
  children?: ReactNode
}) {
  const u = useDesignScale()
  const face = { width: w * u, height: h * u, borderRadius: radius * u, backgroundColor: bg }
  return (
    <View style={[{ width: w * u, height: h * u }, style]}>
      <View style={[face, { position: 'absolute', top: lift * u, backgroundColor: edge }]} />
      {onPress ? (
        <Pressable
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={hint}
          accessibilityState={{ disabled }}
          style={({ pressed }) => [
            face,
            { alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.5 : 1 },
            pressed && { transform: [{ translateY: lift * u * 0.6 }] },
          ]}
        >
          {children}
        </Pressable>
      ) : (
        <View style={face}>{children}</View>
      )}
    </View>
  )
}

/** Fade and rise on entry (320 ms, 45 ms stagger by `index`). Off with reduce-motion. */
export function Rise({
  index,
  style,
  children,
}: {
  index: number
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}) {
  const reduce = useReducedMotion()
  const u = useDesignScale()
  const p = useSharedValue(reduce ? 1 : 0)
  useEffect(() => {
    if (!reduce) p.value = withDelay(index * 45, withTiming(1, { duration: 320, easing: EASE_OUT }))
  }, [reduce, index, p])
  const anim = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 12 * u }],
  }))
  return <Animated.View style={[style, anim]}>{children}</Animated.View>
}

/** A quest's tile glyph. */
export function QuestGlyph({ icon, size }: { icon: QuestIcon; size: number }) {
  if (icon === 'book') return <Book size={size} />
  if (icon === 'pray') return <Pray size={size} />
  if (icon === 'flame') return <Flame size={size} />
  return <Spark size={size} />
}

/** White italic title with a dark outline behind it (the CSS `paint-order: stroke fill`). */
export function OutlinedTitle({ children, size }: { children: string; size: number }) {
  const u = useDesignScale()
  const fs = size * u
  const width = fs * children.length * 0.78
  const height = fs * 1.35
  const common = {
    x: 2 * u,
    y: fs * 1.02,
    fontSize: fs,
    fontFamily: rubik[800],
    letterSpacing: fs * 0.01,
  }
  return (
    <Svg
      width={width}
      height={height}
      accessible
      accessibilityRole="header"
      accessibilityLabel={children}
    >
      <SvgText
        {...common}
        fill={qc.outline}
        stroke={qc.outline}
        strokeWidth={3.5 * u}
        strokeLinejoin="round"
      >
        {children}
      </SvgText>
      <SvgText {...common} fill={qc.white}>
        {children}
      </SvgText>
    </Svg>
  )
}
