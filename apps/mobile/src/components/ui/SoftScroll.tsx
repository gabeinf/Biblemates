import { useCallback, useRef, type ComponentProps, type ComponentType, type Ref } from 'react'
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'

/** How far rows fade out, in pt. */
export const FADE = 16

/** How strongly the first and the last end fade, 0 to 1: nothing at an end that is reached, or before anything is measured. */
export function endsOf(at: number, view: number, content: number): [number, number] {
  if (!view || !content) return [0, 0]
  const part = (more: number) => Math.max(0, Math.min(1, more / FADE))
  return [part(at), part(content - view - at)]
}

/** Follows a scroll view: spread `follow` on it and draw `SoftEnds` with `ends` after it. */
export function useSoftEnds(horizontal = false) {
  const first = useSharedValue(0),
    last = useSharedValue(0)
  const size = useRef({ at: 0, view: 0, content: 0 })
  const note = useCallback(
    (now: Partial<typeof size.current>) => {
      Object.assign(size.current, now)
      const { at, view, content } = size.current
      const [a, b] = endsOf(at, view, content)
      first.set(a)
      last.set(b)
    },
    [first, last],
  )
  const follow = {
    onScroll: ({
      nativeEvent: { contentOffset: o },
    }: {
      nativeEvent: { contentOffset: { x: number; y: number } }
    }) => note({ at: horizontal ? o.x : o.y }),
    onLayout: ({
      nativeEvent: { layout: l },
    }: {
      nativeEvent: { layout: { width: number; height: number } }
    }) => note({ view: horizontal ? l.width : l.height }),
    onContentSizeChange: (w: number, h: number) => note({ content: horizontal ? w : h }),
    scrollEventThrottle: 16,
  }
  return { follow, ends: [first, last] as const }
}

/** `color`: what lies behind the list, as #rrggbb or #rrggbbaa. */
export function SoftEnds({
  ends,
  color,
  horizontal,
}: {
  ends: readonly [SharedValue<number>, SharedValue<number>]
  color: string
  horizontal?: boolean
}) {
  return (
    <>
      <End on={ends[0]} color={color} horizontal={horizontal} first />
      <End on={ends[1]} color={color} horizontal={horizontal} />
    </>
  )
}

function End({
  on,
  color,
  horizontal,
  first,
}: {
  on: SharedValue<number>
  color: string
  horizontal?: boolean
  first?: boolean
}) {
  const shown = useAnimatedStyle(() => ({ opacity: on.get() }))
  const clear = `${color.slice(0, 7)}00`
  return (
    <Animated.View
      testID={first ? 'fade-first' : 'fade-last'}
      pointerEvents="none"
      style={[
        styles.end,
        horizontal ? styles.side : styles.edge,
        first ? styles.first : horizontal ? styles.right : styles.bottom,
        shown,
      ]}
    >
      <LinearGradient
        colors={first ? [color, clear] : [clear, color]}
        start={{ x: 0, y: 0 }}
        end={horizontal ? { x: 1, y: 0 } : { x: 0, y: 1 }}
        style={styles.fill}
      />
    </Animated.View>
  )
}

/**
 * A scroll view whose rows fade into `color` at an end where there is more. `style` and `onLayout` are the box's own; everything
 * else goes to the scroll view. `as`: another kind of scroll view.
 */
export function SoftScroll({
  color,
  style,
  as,
  onLayout,
  onScroll,
  horizontal,
  ...rest
}: Omit<ComponentProps<typeof ScrollView>, 'ref' | 'horizontal'> & {
  color: string
  horizontal?: boolean
  as?: ComponentType<never>
  /** For a keyboard-aware `as`. */
  bottomOffset?: number
  ref?: Ref<ScrollViewInstance>
}) {
  const Scroll = (as ?? ScrollView) as typeof ScrollView
  const { follow, ends } = useSoftEnds(horizontal)
  return (
    <View style={[styles.box, style]} onLayout={onLayout}>
      <Scroll
        {...rest}
        {...follow}
        horizontal={horizontal}
        onScroll={(e) => {
          follow.onScroll(e)
          onScroll?.(e)
        }}
      />
      <SoftEnds ends={ends} color={color} horizontal={horizontal} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexGrow: 1, flexShrink: 1 },
  fill: { flex: 1 },
  end: { position: 'absolute' },
  edge: { left: 0, right: 0, height: FADE },
  side: { top: 0, bottom: 0, width: FADE },
  first: { left: 0, top: 0 },
  right: { right: 0 },
  bottom: { bottom: 0 },
})
