/**
 * 2 · Sneak peek. Three swipeable cards (Today's Path, the circle's fire, the pasture) with the sheep commenting on each.
 * The deck nudges left on load to show it swipes. See docs/specs/onboarding.md → "2 · Sneak peek".
 */
import { useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { Meadow } from '../../../components/onboarding/Meadow'
import { CARD_GAP, CARD_W, PEEK, PEEK_INTRO, PeekCard } from '../../../components/onboarding/PeekCards'
import { Say } from '../../../components/onboarding/Say'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Stage } from '../../../components/onboarding/Stage'
import { useScript } from '../../../components/onboarding/useScript'
import { Box } from '../../../components/quests/parts'
import { DockButton } from '../../../components/session/parts'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import type { SheepMood } from '../../../lib/rive-contract'
import { oc } from '../../../theme/onboarding'
import { sc } from '../../../theme/study'

/** How far the deck slides to show there is more (reference px), and when it does it again. */
const NUDGE = 46
const NUDGES_MS = [1000, 4200]

export default function SneakPeek() {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const { goNext } = useOnboardingNav()
  const [i, setI] = useState(0)
  const [line, setLine] = useState(PEEK_INTRO)
  const [mood, setMood] = useState<SheepMood>('curious')
  const touched = useRef(false)
  const slide = useSharedValue(0)
  const nudgeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: slide.get() * u }] }))
  const step = (CARD_W + CARD_GAP) * u

  useScript((at) => {
    NUDGES_MS.forEach((ms) =>
      at(ms, () => {
        if (touched.current || reduce) return // an untouched deck only
        slide.set(
          withSequence(
            withTiming(-NUDGE, { duration: 340, easing: Easing.bezier(0.3, 0.7, 0.3, 1) }),
            withTiming(6, { duration: 220 }),
            withTiming(0, { duration: 340 }),
          ),
        )
      }),
    )
  })

  const onScroll = (x: number) => {
    const next = Math.max(0, Math.min(PEEK.length - 1, Math.round(x / step)))
    if (next === i) return
    setI(next)
    setLine(PEEK[next].say)
    setMood(PEEK[next].mood)
  }

  return (
    <Stage header min={480} bg={<Meadow />}>
      <Sheep x={4} y={6} size={104} mood={mood} />
      <Say line={line} x={112} y={20} w={172} />
      <Box x={0} y={128} w={299} h={CARD_H_BOX}>
        <ScrollView
          testID="peek-deck"
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScrollBeginDrag={() => (touched.current = true)}
          onScroll={(e) => onScroll(e.nativeEvent.contentOffset.x)}
          contentContainerStyle={{ paddingHorizontal: 29 * u, paddingBottom: 4 * u }}
        >
          <Animated.View style={[{ flexDirection: 'row', gap: CARD_GAP * u }, nudgeStyle]}>
            {PEEK.map((c, k) => (
              <PeekCard key={c.id} i={k as 0 | 1 | 2} />
            ))}
          </Animated.View>
        </ScrollView>
      </Box>
      <Box x={0} y={128 + CARD_H_BOX + 8} w={299} style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 * u }}>
        {PEEK.map((c, k) => (
          <View
            key={c.id}
            testID={k === i ? 'dot-on' : 'dot'}
            style={{ width: (k === i ? 20 : 7) * u, height: 7 * u, borderRadius: 99, backgroundColor: k === i ? sc.green : oc.dot }}
          />
        ))}
      </Box>
      <Box x={18} w={263} style={{ bottom: 20 * u }}>
        <DockButton testID="try" label="Try one with me" ready onPress={() => goNext()} />
      </Box>
    </Stage>
  )
}

const CARD_H_BOX = 320
