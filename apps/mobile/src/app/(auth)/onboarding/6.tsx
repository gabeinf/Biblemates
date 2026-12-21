/**
 * 6 · Lesson done. +5 seeds, the first sprout planted, confetti. The seeds wait in the draft until sign-up writes them.
 * See docs/specs/onboarding.md → "6 · Lesson done".
 */
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated'
import Svg, { Ellipse, G, Path } from 'react-native-svg'
import { Confetti } from '../../../components/onboarding/Confetti'
import { Meadow } from '../../../components/onboarding/Meadow'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Stage } from '../../../components/onboarding/Stage'
import { useScript } from '../../../components/onboarding/useScript'
import { Box, OutlinedTitle, Txt } from '../../../components/quests/parts'
import { DockButton } from '../../../components/session/parts'
import { haptic } from '../../../components/ui/haptics'
import { SeedIcon } from '../../../components/ui/SeedIcon'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { updateDraft } from '../../../lib/onboarding-draft'
import { LESSON_SEEDS } from '../../../lib/onboarding-lesson'
import type { SheepMood } from '../../../lib/rive-contract'
import { feedback } from '../../../lib/session-feedback'
import { oc } from '../../../theme/onboarding'
import { ss } from '../../../theme/session'

export default function LessonDone() {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const { goNext } = useOnboardingNav()
  const [mood, setMood] = useState<SheepMood>('celebrate')
  const grow = useSharedValue(reduce ? 1 : 0)
  const pop = useSharedValue(reduce ? 1 : 0)
  const growStyle = useAnimatedStyle(() => ({ transform: [{ scale: grow.get() }] }))
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }))

  useEffect(() => {
    updateDraft({ seeds: LESSON_SEEDS })
    feedback('done')
    haptic.success()
    if (reduce) return
    pop.set(withDelay(500, withSpring(1, { damping: 9, stiffness: 160 })))
    grow.set(withDelay(700, withSpring(1, { damping: 9, stiffness: 120 })))
  }, [reduce, grow, pop])

  useScript((at) => {
    setMood('celebrate')
    at(2600, () => setMood('proud'))
  })

  return (
    <Stage bg={<Meadow />}>
      <Confetti />
      <Box x={0} y={44} w={299} style={{ alignItems: 'center' }}>
        <OutlinedTitle size={28} center>LESSON DONE!</OutlinedTitle>
      </Box>
      <Box x={0} y={94} w={299} style={{ alignItems: 'center' }}>
        <Animated.View
          testID="seeds-pill"
          accessible
          accessibilityLabel="Plus 5 seeds"
          style={[
            popStyle,
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5 * u,
              backgroundColor: ss.white,
              borderRadius: 99,
              paddingVertical: 6 * u,
              paddingHorizontal: 14 * u,
            },
          ]}
        >
          <Txt size={14} weight={700} color={oc.pillInk}>
            +{LESSON_SEEDS}
          </Txt>
          <SeedIcon size={16 * u} />
        </Animated.View>
      </Box>
      <Sheep x={60} y={196} size={180} mood={mood} />
      <Box x={100} y={392} w={100} h={60} style={{ alignItems: 'center', justifyContent: 'flex-end' }}>
        <View style={{ width: 70 * u, height: 58 * u }}>
          <Svg width={70 * u} height={58 * u} viewBox="0 0 70 58" style={{ overflow: 'visible' }}>
            <Ellipse cx={35} cy={54} rx={26} ry={5} fill={oc.shadow} />
            <Path d="M12 40h46l-5 14H17z" fill={oc.pot} stroke={oc.potEdge} strokeWidth={3} strokeLinejoin="round" />
          </Svg>
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, growStyle]}>
            <Svg width={70 * u} height={58 * u} viewBox="0 0 70 58" style={{ overflow: 'visible' }}>
              <G>
                <Path d="M35 40V20" stroke={oc.stem} strokeWidth={4} strokeLinecap="round" />
                <Path
                  d="M35 26q-18 0-20-16 18 0 20 16zM35 22q18 0 20-16-18 0-20 16z"
                  fill={oc.leaf}
                  stroke={oc.potEdge}
                  strokeWidth={3}
                  strokeLinejoin="round"
                />
              </G>
            </Svg>
          </Animated.View>
        </View>
      </Box>
      <Box x={20} y={464} w={259}>
        <Txt size={13} weight={700} lineHeight={17} color={oc.note} style={{ textAlign: 'center' }}>
          Your first sprout is planted. Now let’s make a sheep that looks like you!
        </Txt>
      </Box>
      <Box x={18} w={263} style={{ bottom: 26 * u }}>
        <DockButton testID="make" label="Make my sheep" ready onPress={() => goNext()} />
      </Box>
    </Stage>
  )
}
