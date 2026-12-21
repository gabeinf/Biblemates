import { useCallback, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { DRAIN_MS, HOLD_MS } from '../../lib/onboarding-lesson'
import { oc } from '../../theme/onboarding'
import { sc } from '../../theme/study'
import { Txt } from '../quests/parts'
import { TextLink, WEB_NO_SELECT } from '../session/parts'
import { ss } from '../../theme/session'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const C = 2 * Math.PI * 68

/**
 * The hold-to-say-it ring (132 reference px). Holding fills it in HOLD_MS and says "Amen"; letting go drains it back.
 * With reduce-motion there is no ring to watch: one tap says it. "Tap instead" is always there for people who cannot hold.
 */
export function HoldRing({
  onStart,
  onRelease,
  onDone,
}: {
  onStart: () => void
  onRelease: () => void
  onDone: () => void
}) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const p = useSharedValue(0)
  const [on, setOn] = useState(false)
  const [done, setDone] = useState(false)
  const finished = useRef(false)

  const finish = useCallback(() => {
    if (finished.current) return
    finished.current = true
    cancelAnimation(p)
    p.set(withTiming(1, { duration: reduce ? 0 : 200 }))
    setOn(false)
    setDone(true)
    onDone()
  }, [p, reduce, onDone])

  const start = () => {
    if (finished.current) return
    setOn(true)
    onStart()
    cancelAnimation(p)
    p.set(
      withTiming(1, { duration: HOLD_MS * (1 - p.get()), easing: Easing.linear }, (fin) => {
        if (fin) runOnJS(finish)()
      }),
    )
  }
  const stop = () => {
    if (finished.current) return
    setOn(false)
    cancelAnimation(p)
    p.set(withTiming(0, { duration: DRAIN_MS }))
    onRelease()
  }

  const ring = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - p.get()) }))
  const label = done ? 'Amen' : reduce ? 'Tap and\nsay it' : 'Hold and\nsay it'
  return (
    <View style={{ alignItems: 'center' }}>
      <View
        style={{ width: 150 * u, height: 150 * u, alignItems: 'center', justifyContent: 'center' }}
      >
        <Svg
          width={150 * u}
          height={150 * u}
          viewBox="0 0 150 150"
          style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
        >
          <Circle cx={75} cy={75} r={68} fill="none" stroke={oc.ringTrack} strokeWidth={9} />
          <AnimatedCircle
            cx={75}
            cy={75}
            r={68}
            fill="none"
            stroke={sc.green}
            strokeWidth={9}
            strokeLinecap="round"
            strokeDasharray={C}
            animatedProps={ring}
          />
        </Svg>
        <View style={{ width: 132 * u, height: 132 * u }}>
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 5 * u,
              bottom: -5 * u,
              borderRadius: 132 * u,
              backgroundColor: done ? oc.holdDoneEdge : oc.holdEdge,
            }}
          />
          <Pressable
            testID="hold"
            onPress={reduce ? finish : undefined}
            onPressIn={reduce ? undefined : start}
            onPressOut={reduce ? undefined : stop}
            accessibilityRole="button"
            accessibilityLabel={
              done ? 'Amen' : reduce ? 'Tap to say it back' : 'Hold to say it back'
            }
            accessibilityState={{ disabled: done }}
            style={{
              flex: 1,
              borderRadius: 132 * u,
              backgroundColor: done ? oc.holdDoneBg : oc.refBg,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ scale: on ? 0.95 : 1 }],
              ...WEB_NO_SELECT,
            }}
          >
            <Txt
              size={14}
              weight={700}
              color={done ? oc.holdDoneInk : oc.refInk}
              lineHeight={17}
              style={{ textAlign: 'center', userSelect: 'none' }}
            >
              {label}
            </Txt>
          </Pressable>
        </View>
      </View>
      {!done && !reduce && (
        <TextLink
          testID="tap-instead"
          label="Tap instead"
          onPress={finish}
          size={9.5}
          color={ss.muted}
        />
      )}
    </View>
  )
}
