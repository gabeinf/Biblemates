import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { ARC, ARC_LENGTH, END_T, PATH, STOP_T, arcPoint } from '../../lib/today-goals'
import { tc } from '../../theme/today'
import { EASE_IN_OUT, EASE_OUT, Txt } from '../quests/parts'
import { useMyLook } from '../../lib/look-store'
import { SheepPfp } from '../SheepPfp'
import { Moon, Sun, Sunrise } from './icons'

const NODE = 25
const ARC_D = `M${ARC.p0[0]} ${ARC.p0[1]}Q${ARC.p1[0]} ${ARC.p1[1]} ${ARC.p2[0]} ${ARC.p2[1]}`

/** A stop on the arc: green until passed, then gold (0.3 s). The end node also pulses once it is gold. */
function Stop({ id, t, on, pulse, children }: { id: string; t: number; on: boolean; pulse?: boolean; children: React.ReactNode }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const p = useSharedValue(on ? 1 : 0)
  const s = useSharedValue(1)
  useEffect(() => {
    p.value = reduce ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: 300 })
  }, [on, reduce, p])
  useEffect(() => {
    if (pulse && on && !reduce)
      s.value = withRepeat(
        withSequence(
          withTiming(1.14, { duration: 700, easing: EASE_IN_OUT }),
          withTiming(1, { duration: 700, easing: EASE_IN_OUT }),
        ),
        -1,
      )
    else s.value = 1
  }, [pulse, on, reduce, s])
  const [x, y] = arcPoint(t)
  const anim = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], [tc.stopOff, tc.gold]),
    transform: [{ scale: s.value }],
  }))
  return (
    <Animated.View
      testID={id}
      accessibilityState={{ selected: on }}
      style={[
        {
          position: 'absolute',
          left: (x - NODE / 2) * u,
          top: (y + ARC.top - NODE / 2) * u,
          width: NODE * u,
          height: NODE * u,
          borderRadius: NODE * u,
          borderWidth: 2.5 * u,
          borderColor: tc.white,
          alignItems: 'center',
          justifyContent: 'center',
        },
        anim,
      ]}
    >
      {children}
    </Animated.View>
  )
}

/** The player's own pfp as the marker: it moves along the arc to `t` with a 0.6 s ease. */
function Marker({ t }: { t: number }) {
  const u = useDesignScale()
  const look = useMyLook()
  const reduce = useReducedMotion()
  const v = useSharedValue(t)
  useEffect(() => {
    v.value = reduce ? t : withTiming(t, { duration: 600, easing: EASE_OUT })
  }, [t, reduce, v])
  const anim = useAnimatedStyle(() => {
    const k = v.value
    const w = 1 - k
    const x = w * w * ARC.p0[0] + 2 * w * k * ARC.p1[0] + k * k * ARC.p2[0]
    const y = w * w * ARC.p0[1] + 2 * w * k * ARC.p1[1] + k * k * ARC.p2[1]
    return { left: (x - NODE / 2) * u, top: (y + ARC.top - NODE / 2) * u }
  })
  return (
    <Animated.View
      testID="marker"
      style={[
        {
          position: 'absolute',
          width: NODE * u,
          height: NODE * u,
          borderRadius: NODE * u,
          borderWidth: 2.5 * u,
          borderColor: tc.white,
          backgroundColor: tc.marker,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2,
        },
        anim,
      ]}
    >
      <SheepPfp look={look} size={20 * u} ring={tc.marker} />
    </Animated.View>
  )
}

/**
 * Today's Path card (reference left 12, top 236, 275 x 104): title and period label, the dotted U arc with the yellow
 * progress stroke, three stops, the end node, the sheep marker and the one-line message bar.
 * `step` 0..3 picks the period, marker position and gold stops; `message` is the path or weather message.
 */
export function PathCard({ step, message, doneCount, total }: { step: number; message: string; doneCount: number; total: number }) {
  const u = useDesignScale()
  const path = PATH[step]
  return (
    <View
      testID="path-card"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Today’s Path. ${path.period}. ${message}`}
      accessibilityValue={{ min: 0, max: total, now: doneCount, text: `${doneCount} of ${total} goals done` }}
      style={{ width: 275 * u, height: 104 * u, borderRadius: 14 * u, backgroundColor: tc.card }}
    >
      <View
        style={{
          position: 'absolute',
          left: 11 * u,
          right: 11 * u,
          top: 11 * u,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        <Txt size={11.5} weight={700} color={tc.white} numberOfLines={1} fit>
          Today’s Path
        </Txt>
        <Txt size={11.5} weight={400} color={tc.white} testID="period">
          {path.period}
        </Txt>
      </View>
      <Svg
        width={275 * u}
        height={60 * u}
        viewBox="0 0 275 60"
        style={{ position: 'absolute', left: 0, top: ARC.top * u }}
      >
        <Path d={ARC_D} fill="none" stroke={tc.dots} strokeWidth={4} strokeLinecap="round" strokeDasharray="0.1 8.5" />
        <Path
          d={ARC_D}
          fill="none"
          stroke={tc.progress}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={[path.t * ARC_LENGTH, ARC_LENGTH]}
        />
      </Svg>
      <Stop id="stop-0" t={STOP_T[0]} on={step >= 1}>
        <Sunrise size={15 * u} />
      </Stop>
      <Stop id="stop-1" t={STOP_T[1]} on={step >= 2}>
        <Sun size={15 * u} />
      </Stop>
      <Stop id="stop-2" t={STOP_T[2]} on={step >= 3}>
        <Moon size={14 * u} />
      </Stop>
      <Stop id="end-node" t={END_T} on={step >= 3} pulse>
        <Txt size={13} weight="800upright" color={tc.white}>
          ?
        </Txt>
      </Stop>
      <Marker t={path.t} />
      <View
        testID="msg-bar"
        style={{
          position: 'absolute',
          left: 4 * u,
          right: 4 * u,
          top: 82 * u,
          height: 20 * u,
          borderBottomLeftRadius: 11 * u,
          borderBottomRightRadius: 11 * u,
          backgroundColor: tc.bar,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 14 * u,
        }}
      >
        <Txt
          size={9}
          weight={400}
          color={tc.white}
          numberOfLines={1}
          fit
          accessibilityLiveRegion="polite"
          testID="path-message"
          style={{ textAlign: 'center' }}
        >
          {message}
        </Txt>
      </View>
    </View>
  )
}
