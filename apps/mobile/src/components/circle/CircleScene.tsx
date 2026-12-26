import { Fragment, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { View } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { FIRE_SEATS, SHEEP_SLOTS, type SeatOf } from '../../lib/circle-people'
import type { SheepMood } from '../../lib/rive-contract'
import { sceneTint } from '../../lib/sheep-tint'
import { cc } from '../../theme/circle'
import { LambView } from '../ui/LambView'
import type { SheepLook } from '../../lib/sheepLook'
import { Box, EASE_IN_OUT, Txt } from '../quests/parts'

/** The dusk scene (reference y 0..262): sky, stars, hills, ground, glow and the logs under the fire. */
export function DuskScene({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 299 262" accessible={false}>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={cc.skyTop} />
          <Stop offset="0.55" stopColor={cc.skyMid} />
          <Stop offset="1" stopColor={cc.skyLow} />
        </LinearGradient>
        <RadialGradient id="glow" cx="0.5" cy="0.62" r="0.5">
          <Stop offset="0" stopColor={cc.glow} stopOpacity={0.75} />
          <Stop offset="1" stopColor={cc.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={299} height={262} fill="url(#sky)" />
      <G fill={cc.star}>
        <Circle cx={26} cy={30} r={1.8} />
        <Circle cx={88} cy={18} r={1.5} />
        <Circle cx={236} cy={26} r={2} />
        <Circle cx={270} cy={64} r={1.5} />
        <Circle cx={52} cy={76} r={1.5} />
        <Path d="M200 44l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
      </G>
      <Path d="M0 150Q50 118 110 138T220 128T299 140V262H0Z" fill={cc.hillBack} />
      <Path d="M0 176Q90 150 170 170T299 162V262H0Z" fill={cc.hillFront} />
      <Ellipse cx={150} cy={236} rx={190} ry={26} fill={cc.ground} />
      <Rect width={299} height={262} fill="url(#glow)" />
      <G transform="translate(150 224)">
        <Ellipse cy={4} rx={34} ry={7} fill={cc.fireShadow} />
        <Path
          d="M-26 0L26 -6M-26 -6L26 0"
          stroke={cc.logDark}
          strokeWidth={7}
          strokeLinecap="round"
        />
        <Path
          d="M-26 0L26 -6M-26 -6L26 0"
          stroke={cc.logLight}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </G>
    </Svg>
  )
}

// Each flame is its own small SVG sized to its path's bounding box (in fire-local px), so it can scale and skew
// about its bottom centre like the reference's `transform-origin: 50% 100%`.
const FLAMES = [
  {
    box: [-20, -52, 40, 58],
    d: 'M0-52C4-36 20-30 20-14a20 20 0 0 1-40 0c0-10 5-15 10-20 1 6 3 9 6 10C-4-30-6-42 0-52z',
    fill: cc.flameOuter,
    ms: 1100,
    delay: 0,
  },
  {
    box: [-14, -36, 28, 40],
    d: 'M0-36C3-26 14-22 14-10a14 14 0 0 1-28 0c0-7 4-10 7-14 1 4 2 6 4 7C-3-24-4-31 0-36z',
    fill: cc.flameMid,
    ms: 800,
    delay: 200,
  },
  {
    box: [-8, -22, 16, 24],
    d: 'M0-22C2-16 8-14 8-6a8 8 0 0 1-16 0c0-4 2-6 4-8 .5 2 1 3 2.5 3.5C-1-14-2-18 0-22z',
    fill: cc.flameInner,
    ms: 650,
    delay: 100,
  },
] as const

function Flame({ f, bonfire }: { f: (typeof FLAMES)[number]; bonfire: boolean }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const p = useSharedValue(0)
  const grow = useSharedValue(bonfire ? 1.25 : 1)
  useEffect(() => {
    if (reduce) return
    p.value = withDelay(
      f.delay,
      withRepeat(withTiming(1, { duration: f.ms, easing: Easing.inOut(Easing.ease) }), -1, true),
    )
  }, [reduce, f, p])
  useEffect(() => {
    grow.value = withTiming(bonfire ? 1.25 : 1, { duration: 400 })
  }, [bonfire, grow])
  const style = useAnimatedStyle(() => ({
    transform: [
      { scale: grow.value },
      // alternate: scale(1, .9) skewX(2deg) <-> scale(.94, 1.08) skewX(-3deg)
      { scaleX: reduce ? 1 : interpolate(p.value, [0, 1], [1, 0.94]) },
      { scaleY: reduce ? 1 : interpolate(p.value, [0, 1], [0.9, 1.08]) },
      { skewX: `${reduce ? 0 : interpolate(p.value, [0, 1], [2, -3])}deg` },
    ],
  }))
  const [x, y, w, h] = f.box
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (150 + x) * u,
          top: (224 + y) * u,
          width: w * u,
          height: h * u,
        },
        { transformOrigin: '50% 100%' },
        style,
      ]}
    >
      <Svg width={w * u} height={h * u} viewBox={`${x} ${y} ${w} ${h}`}>
        <Path d={f.d} fill={f.fill} />
      </Svg>
    </Animated.View>
  )
}

/** The three flames of the campfire at (150, 224). They flicker, and swell to a bonfire when everyone has lit. */
export function Campfire({ bonfire }: { bonfire: boolean }) {
  return (
    <View testID="campfire" pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
      {FLAMES.map((f, i) => (
        <Flame key={i} f={f} bonfire={bonfire} />
      ))}
    </View>
  )
}

/** A sleeper's floating "z z" (the lab's `zz9`): drifts up and fades, forever. Still when motion is reduced. */
function Zz({ x, y }: { x: number; y: number }) {
  const reduce = useReducedMotion()
  const p = useSharedValue(0)
  useEffect(() => {
    if (!reduce)
      p.value = withRepeat(withTiming(1, { duration: 2400, easing: EASE_IN_OUT }), -1, true)
  }, [reduce, p])
  const style = useAnimatedStyle(() => ({
    opacity: reduce ? 1 : interpolate(p.value, [0, 1], [0.45, 1]),
    transform: [{ translateY: reduce ? 0 : interpolate(p.value, [0, 1], [2, -4]) }],
  }))
  return (
    <Box x={x} y={y} pointerEvents="none" testID="zz">
      <Animated.View style={style}>
        <Txt size={11} weight={700} color={cc.zz}>
          z z
        </Txt>
      </Animated.View>
    </Box>
  )
}

/** A sheep's place: when it changes, the sheep glides there (reduced motion: cuts). */
function Seat({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const dx = useSharedValue(0)
  const dy = useSharedValue(0)
  const last = useRef({ x, y })
  useLayoutEffect(() => {
    const from = last.current
    last.current = { x, y }
    if (reduce || (from.x === x && from.y === y)) return
    dx.value = (from.x - x) * u
    dy.value = (from.y - y) * u
    dx.value = withTiming(0, { duration: 450, easing: EASE_IN_OUT })
    dy.value = withTiming(0, { duration: 450, easing: EASE_IN_OUT })
  }, [x, y, u, reduce, dx, dy])
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: dx.value }, { translateY: dy.value }],
  }))
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      {children}
    </Animated.View>
  )
}

/**
 * One sheep per seat, you first (the main Rive sheep, `mood`). Whoever has not studied today sleeps (sleepy, darker, "z z"), you
 * included, so you wake when you light the fire. Draw order: the back row, then `fire`, then the two beside it. Before the circle
 * has loaded it is just you, awake. A circle from before the limit has more than six: the rest are a "+2" by the fire.
 */
export function Flock({
  seats,
  youId,
  mood,
  looks,
  fire,
}: {
  seats: readonly SeatOf[]
  youId: string
  mood: SheepMood
  /** Each member's own sheep look by user id; a member without one keeps the tinted default. */
  looks?: Readonly<Record<string, SheepLook>>
  fire?: ReactNode
}) {
  const u = useDesignScale()
  const n = Math.min(FIRE_SEATS, Math.max(1, seats.length))
  const more = seats.length - n
  const sheep = SHEEP_SLOTS[n].map(([x, y, w, h], i) => {
    const s = seats[i]
    const asleep = !!s && s.state !== 'in'
    const look = looks?.[s?.id ?? youId] // your own sheep from the first frame, before the circle has loaded
    return (
      <Seat key={s?.id ?? 'you'} x={x} y={y}>
        <Box testID={i === 0 ? 'sheep-main' : `sheep-${i}`} x={x} y={y} w={w} h={h}>
          <LambView
            view="front"
            size={w * u}
            mood={asleep ? 'sleepy' : i === 0 ? mood : 'happy'}
            look={look}
            tint={look ? undefined : sceneTint(i, asleep)}
          />
        </Box>
        {asleep && <Zz x={x + w * 0.58} y={y + h * 0.12} />}
      </Seat>
    )
  })
  // One flat keyed list, so adding a back sheep never remounts the fire or the two beside it.
  return (
    <>
      {[...sheep.slice(2).reverse(), <Fragment key="fire">{fire}</Fragment>, ...sheep.slice(0, 2)]}
      {more > 0 && (
        <Box x={0} y={238} w={299} style={{ alignItems: 'center' }} pointerEvents="none">
          <Txt testID="more" size={10} weight={700} color={cc.white}>
            {`+${more}`}
          </Txt>
        </Box>
      )}
    </>
  )
}
