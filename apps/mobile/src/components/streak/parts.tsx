import { useEffect, useState, type ReactNode } from 'react'
import { ScrollView, Text, View, useWindowDimensions } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, G, Path, RadialGradient, Stop, SvgXml } from 'react-native-svg'
import { PA } from '@biblemates/pasture'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useLooks, useMyLook } from '../../hooks/use-my-look'
import { linesOf } from '../../lib/circle-people'
import { lastWeek, peopleNow, type SharedStreak } from '../../lib/shared-streak'
import { DEFAULT_LOOK } from '../../lib/sheepLook'
import { st } from '../../theme/streak'
import { FlameIcon } from '../circle/parts'
import { SheepPfp } from '../SheepPfp'
import { Crook } from './Crook'
import { EASE_OUT, Slab, Txt, rubik } from '../quests/parts'

/** What everything but the sheep takes, in reference px: the sheep gets the rest, within reason. */
const REST = 408
const RAYS = 460

/** The page of both moments: what does not fit (a short phone, large text) scrolls, the buttons stay at the bottom. */
export function Page({
  bg,
  children,
  footer,
}: {
  bg: string
  /** Gets the sheep's size in reference px. */
  children: (sheep: number) => ReactNode
  footer: ReactNode
}) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const sheep = Math.max(96, Math.min(170, (height - insets.top - insets.bottom) / u - REST))
  return (
    <View style={{ flex: 1, backgroundColor: bg }} testID="together" accessibilityViewIsModal>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          justifyContent: 'space-evenly',
          paddingTop: insets.top + 12 * u,
          paddingBottom: 10 * u,
        }}
      >
        {children(sheep)}
      </ScrollView>
      <View
        style={{
          alignItems: 'center',
          gap: 12 * u,
          paddingTop: 6 * u,
          paddingBottom: Math.max(insets.bottom, 14 * u) + 8 * u,
        }}
      >
        {footer}
      </View>
    </View>
  )
}

/** The white button of both moments; `quiet` is the second one. */
export function BigSlab({
  label,
  onPress,
  color,
  edge,
  quiet,
  disabled,
  children,
}: {
  label: string
  onPress: () => void
  color: string
  edge: string
  quiet?: boolean
  disabled?: boolean
  children?: ReactNode
}) {
  const u = useDesignScale()
  return (
    <Slab
      w={251}
      h={40}
      radius={13}
      lift={3}
      bg={quiet ? st.quiet : st.white}
      edge={edge}
      onPress={onPress}
      disabled={disabled}
      label={label}
    >
      {children ?? (
        <Txt
          size={13}
          weight={700}
          color={color}
          numberOfLines={1}
          fit
          style={{ paddingHorizontal: 10 * u }}
        >
          {label}
        </Txt>
      )}
    </Slab>
  )
}

/** A farm coin, outside the pasture. */
export function FarmCoin({ size }: { size: number }) {
  const u = useDesignScale()
  const xml = PA.coin(40).replace(/ class="[^"]*"| aria-hidden="true"/g, '')
  return <SvgXml xml={xml} width={size * u} height={size * u} />
}

const WEDGE = (() => {
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180
    return `${(50 + 50 * Math.sin(a)).toFixed(2)} ${(50 - 50 * Math.cos(a)).toFixed(2)}`
  }
  return Array.from(
    { length: 12 },
    (_, i) => `M50 50L${at(i * 30)}A50 50 0 0 1 ${at(i * 30 + 13)}Z`,
  )
})()

/** The sunburst behind the sheep, turning once in 70 seconds. Still with reduced motion. */
export function Sunburst() {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const turn = useSharedValue(0)
  useEffect(() => {
    if (!reduce)
      turn.set(withRepeat(withTiming(360, { duration: 70_000, easing: Easing.linear }), -1))
  }, [reduce, turn])
  const anim = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', width: RAYS * 2 * u, height: RAYS * 2 * u }, anim]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" accessible={false}>
        <Defs>
          <RadialGradient id="ray" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <Stop offset="0.2" stopColor={st.ray} stopOpacity={0.16} />
            {/* gone before the buttons, where the scroll view ends */}
            <Stop offset="0.68" stopColor={st.ray} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <G fill="url(#ray)">
          {WEDGE.map((d) => (
            <Path key={d} d={d} />
          ))}
        </G>
      </Svg>
    </Animated.View>
  )
}

/** Rises into place (`at` = its turn). With reduced motion it is there. */
export function Pop({ at, children }: { at: number; children: ReactNode }) {
  const reduce = useReducedMotion()
  const p = useSharedValue(reduce ? 1 : 0)
  useEffect(() => {
    if (!reduce) p.set(withDelay(at * 70, withTiming(1, { duration: 400, easing: EASE_OUT })))
  }, [at, reduce, p])
  const anim = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ scale: 0.6 + 0.4 * p.get() }],
  }))
  return <Animated.View style={anim}>{children}</Animated.View>
}

const ROLL_AFTER_MS = 900

/** The big number. `from`: it rolls up from there. Read out with the line below it, not here. */
export function BigNumber({ n, from = n }: { n: number; from?: number }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const rolling = !reduce && from !== n
  const p = useSharedValue(rolling ? 0 : 1)
  useEffect(() => {
    if (rolling) p.set(withDelay(ROLL_AFTER_MS, withTiming(1, { duration: 700, easing: EASE_OUT })))
  }, [rolling, p])
  const h = 76 * u
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: -h * p.get() }] }))
  const digits = (v: number) => (
    <Text
      maxFontSizeMultiplier={1}
      style={{
        height: h,
        lineHeight: h,
        fontFamily: rubik[700],
        fontSize: 70 * u,
        color: st.white,
        textAlign: 'center',
      }}
    >
      {v}
    </Text>
  )
  return (
    <View
      testID="big-number"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      style={{ height: h, overflow: 'hidden', minWidth: 200 * u }}
    >
      {rolling ? (
        <Animated.View style={anim}>
          {digits(from)}
          {digits(n)}
        </Animated.View>
      ) : (
        digits(n)
      )}
    </View>
  )
}

/** Under each picture a flame for everyone the day waits for, mine last. A friend who rests, or joined today, sleeps without one. */
export function Flames({ s }: { s: SharedStreak }) {
  const u = useDesignScale()
  const mine = useMyLook()
  const now = peopleNow(s)
  const looks = useLooks(now.seats.slice(1).map((p) => p.id))
  if (now.solo) return null
  return (
    <View testID="flames" style={{ gap: 6 * u }}>
      {linesOf(now.seats).map((line, i) => (
        <View key={i} style={{ flexDirection: 'row', justifyContent: 'center' }}>
          {line.map((p) => {
            const waited = p.state === 'in' || p.state === 'open'
            const how = { in: 'in', open: 'not yet', rest: 'resting', new: 'new today' }[p.state]
            return (
              <View
                key={p.id}
                testID={`person-${p.state}`}
                accessible
                accessibilityLabel={`${p.label}, ${how}`}
                style={{ width: 47 * u, alignItems: 'center', gap: 2 * u }}
              >
                <View style={{ opacity: waited ? 1 : 0.6 }}>
                  <SheepPfp
                    look={p.you ? mine : (looks?.[p.id] ?? DEFAULT_LOOK)}
                    size={28 * u}
                    name={p.label}
                  />
                </View>
                <View
                  style={{
                    width: 22 * u,
                    height: 22 * u,
                    borderRadius: 11 * u,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor:
                      p.state === 'in' ? st.coin : waited ? st.weekBar : 'transparent',
                  }}
                >
                  {p.state === 'in' ? (
                    <Pop at={p.you ? 7 : 2}>
                      <FlameIcon size={18 * u} />
                    </Pop>
                  ) : waited ? (
                    <View style={{ opacity: 0.5 }}>
                      <FlameIcon size={18 * u} lit={false} />
                    </View>
                  ) : (
                    <Txt size={10} weight={700} color={st.white}>
                      z z
                    </Txt>
                  )}
                </View>
                <Txt
                  testID="person-name"
                  size={9}
                  weight={600}
                  color={st.white}
                  numberOfLines={1}
                  style={{ maxWidth: 45 * u }}
                >
                  {p.label}
                </Txt>
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
}

/** The last seven days: a check, the crook for a repaired one, an empty ring for the others. */
export function WeekRow({ s }: { s: SharedStreak }) {
  const u = useDesignScale()
  return (
    <View
      testID="week-row"
      style={{
        width: 275 * u,
        borderRadius: 13 * u,
        backgroundColor: st.weekBar,
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 9 * u,
        paddingHorizontal: 11 * u,
      }}
    >
      {lastWeek(s).map((d, i) => (
        <View
          key={d.iso}
          accessible
          accessibilityLabel={`${new Date(`${d.iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long' })}, ${d.state ?? (i === 6 ? 'open' : 'no streak')}`}
          style={{ alignItems: 'center', gap: 5 * u }}
        >
          <Txt size={9.5} weight={600} color={st.white}>
            {d.label}
          </Txt>
          <Pop at={i + 3}>
            <View
              style={{
                width: 27 * u,
                height: 27 * u,
                borderRadius: 14 * u,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: d.state === 'complete' ? st.coin : 'transparent',
                borderWidth: d.state === 'complete' || d.state === 'repaired' ? 0 : 2 * u,
                borderColor: st.missed,
              }}
            >
              {d.state === 'complete' && <CheckMark size={17 * u} />}
              {d.state === 'repaired' && <Crook size={26 * u} />}
            </View>
          </Pop>
        </View>
      ))}
    </View>
  )
}

const CheckMark = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
    <Path
      d="M5 12.5l4.5 4.5L19 7"
      stroke={st.check}
      strokeWidth={4.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

/** The crook behind the sheep. `mended`: it swings upright once. */
export function BigCrook({ height, mended }: { height: number; mended: boolean }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const [was] = useState(mended)
  const p = useSharedValue(mended ? 1 : 0)
  useEffect(() => {
    if (mended && !was) p.set(withTiming(1, { duration: reduce ? 0 : 700, easing: EASE_OUT }))
  }, [mended, was, reduce, p])
  const anim = useAnimatedStyle(() => ({ transform: [{ rotate: `${p.get() * 24}deg` }] }))
  return (
    <Animated.View style={anim} testID={mended ? 'crook-mended' : 'crook'}>
      <Crook size={height * u} />
    </Animated.View>
  )
}
