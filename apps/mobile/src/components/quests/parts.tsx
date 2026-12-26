import { useEffect, useState, type ReactNode } from 'react'
import {
  Pressable,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewProps,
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
import { useDesignScale } from '../../hooks/use-design-scale'
import type { QuestIcon } from '../../lib/quests'
import { Book, Flame, Pray, Spark } from './icons'
import { qc } from '../../theme/quests'

/** Rubik (theme/fonts.ts). Weights 500 / 600 / 700, plus 800 italic for the outlined title. */
export const rubik = {
  400: 'Rubik_400Regular',
  500: 'Rubik_500Medium',
  600: 'Rubik_600SemiBold',
  700: 'Rubik_700Bold',
  800: 'Rubik_800ExtraBold_Italic',
  /** Upright 800, for the Today end node's "?". */
  '800upright': 'Rubik_800ExtraBold',
} as const

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
/** CSS `ease-in-out`, for the crate pulse. */
export const EASE_IN_OUT = Easing.bezier(0.42, 0, 0.58, 1)

/** The largest system text scale the absolute layout is built for (130%). */
export const MAX_TEXT_SCALE = 1.3

/**
 * Text sized in reference px. Scales with system text up to 130%; `lineHeight` (reference px) grows with it so
 * wrapped lines never overlap. Boxes with a fixed height pass `fit` so the text shrinks back instead of spilling.
 */
export function Txt({
  size,
  weight = 600,
  color,
  lineHeight,
  fit,
  style,
  ...rest
}: TextProps & {
  size: number
  weight?: keyof typeof rubik
  color: string
  lineHeight?: number
  fit?: boolean
  style?: StyleProp<TextStyle>
}) {
  const u = useDesignScale()
  const { fontScale } = useWindowDimensions()
  const k = Math.min(fontScale, MAX_TEXT_SCALE)
  return (
    <Text
      maxFontSizeMultiplier={MAX_TEXT_SCALE}
      adjustsFontSizeToFit={fit}
      minimumFontScale={fit ? 1 / MAX_TEXT_SCALE : undefined}
      {...rest}
      style={[
        { fontFamily: rubik[weight], fontSize: size * u, color },
        lineHeight != null && { lineHeight: lineHeight * u * k },
        style,
      ]}
    />
  )
}

/** The room of a number that is not known yet: a figure space is as wide as a digit. Never show 0 for it. */
export const blank = (digits: number) => '\u2007'.repeat(digits)
/** The same once asking for it has failed: a dash, so no gap stays on the screen. */
export const missing = (q: { isError: boolean }, digits: number) => (q.isError ? '–' : blank(digits))

/** A reference-px absolute box. Give `rise` (the stagger index) to rise it in with the first screen (see `Rise`). */
export function Box({
  x,
  y,
  w,
  h,
  rise,
  style,
  children,
  ...rest
}: Omit<ViewProps, 'style'> & {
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
      <Rise index={rise} style={[pos, style]} {...rest}>
        {children}
      </Rise>
    )
  return (
    <View style={[pos, style]} {...rest}>
      {children}
    </View>
  )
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
  testID,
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
  testID?: string
  children?: ReactNode
}) {
  const u = useDesignScale()
  const face = { width: w * u, height: h * u, borderRadius: radius * u, backgroundColor: bg }
  return (
    <View testID={testID} style={[{ width: w * u, height: h * u }, style]}>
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

let entered = false

/**
 * The first screen of an app start rises into place (320 ms, 45 ms stagger by `index`); everything after it is simply
 * there. It never fades, so nothing is missing meanwhile. Off with reduce-motion.
 */
export function Rise({
  index,
  style,
  children,
  ...rest
}: Omit<ViewProps, 'style'> & {
  index: number
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}) {
  const reduce = useReducedMotion()
  const u = useDesignScale()
  const [first] = useState(() => !entered && !reduce)
  const p = useSharedValue(first ? 0 : 1)
  useEffect(() => {
    entered = true
    if (first) p.value = withDelay(index * 45, withTiming(1, { duration: 320, easing: EASE_OUT }))
  }, [first, index, p])
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * 12 * u }] }))
  return (
    <Animated.View style={[style, anim]} {...rest}>
      {children}
    </Animated.View>
  )
}

/** A quest's tile glyph. */
export function QuestGlyph({ icon }: { icon: QuestIcon }) {
  const u = useDesignScale()
  if (icon === 'book') return <Book size={26 * u} />
  if (icon === 'pray') return <Pray size={27 * u} />
  if (icon === 'flame') return <Flame size={22 * u} />
  return <Spark size={27 * u} />
}

/**
 * White italic title with a dark outline behind it (the CSS `text-stroke` under the fill). React Native has no text
 * stroke, so the outline is eight dark copies of the text pushed around the white one; it renders the same on every platform.
 */
export function OutlinedTitle({ children, size, center }: { children: string; size: number; center?: boolean }) {
  const u = useDesignScale()
  const r = 1.75 * u // CSS strokes 3.5u centered on the glyph edge; half of it shows outside the fill
  const text = { fontFamily: rubik[800], fontSize: size * u, letterSpacing: size * u * 0.01 }
  const copies = [
    [-r, 0],
    [r, 0],
    [0, -r],
    [0, r],
    [-r * 0.7, -r * 0.7],
    [r * 0.7, -r * 0.7],
    [-r * 0.7, r * 0.7],
    [r * 0.7, r * 0.7],
  ]
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={children}
      style={{ alignSelf: center ? 'center' : 'flex-start', padding: r, margin: -r }}
    >
      {copies.map(([dx, dy], i) => (
        <Text
          key={i}
          importantForAccessibility="no"
          accessibilityElementsHidden
          maxFontSizeMultiplier={MAX_TEXT_SCALE}
          style={[text, { position: 'absolute', left: r + dx, top: r + dy, color: qc.outline }]}
        >
          {children}
        </Text>
      ))}
      <Text
        testID="title-text"
        maxFontSizeMultiplier={MAX_TEXT_SCALE}
        style={[text, { color: qc.white }]}
      >
        {children}
      </Text>
    </View>
  )
}
