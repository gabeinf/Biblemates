/**
 * 1 · Peek. The sheep pops up over the hill and says hello. Then "Hi, Woolly!", or a way out for people who already have
 * an account or an invite code. See docs/specs/onboarding.md → "1 · Peek".
 */
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { FrontHill, Meadow } from '../../../components/onboarding/Meadow'
import { Say } from '../../../components/onboarding/Say'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Stage } from '../../../components/onboarding/Stage'
import { useScript } from '../../../components/onboarding/useScript'
import { Box, OutlinedTitle } from '../../../components/quests/parts'
import { DockButton, TextLink } from '../../../components/session/parts'
import { haptic } from '../../../components/ui/haptics'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { stepHref } from '../../../lib/onboarding-flow'
import type { SheepMood } from '../../../lib/rive-contract'
import { ss } from '../../../theme/session'

/** How far the sheep sits below its spot while it hides behind the hill (reference px). */
const HIDDEN = 168

export default function Peek() {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const router = useRouter()
  const { goNext } = useOnboardingNav()
  const [line, setLine] = useState('…psst.')
  const [mood, setMood] = useState<SheepMood>('peek')
  const [ready, setReady] = useState(false)
  const up = useSharedValue(reduce ? 0 : 1)
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: up.get() * HIDDEN * u }] }))

  useScript((at) => {
    setLine('…psst.')
    setMood('peek')
    setReady(false)
    up.set(reduce ? 0 : 1)
    at(1300, () => {
      up.set(withTiming(0, { duration: reduce ? 0 : 1000, easing: Easing.bezier(0.3, 1.3, 0.5, 1) }))
      setMood('happy')
      setLine('Baa! Over here!')
      haptic.tap()
    })
    at(2900, () => {
      setMood('encouraging')
      setLine('I’m Woolly, your little shepherd’s helper. Welcome to Biblemates!')
      setReady(true)
    })
    at(5200, () => setMood('idle'))
  })

  return (
    <Stage bg={<Meadow />}>
      <Box x={0} y={34} w={299} style={{ alignItems: 'center' }}>
        <OutlinedTitle size={27} center>BIBLEMATES</OutlinedTitle>
      </Box>
      <Animated.View style={[StyleSheet.absoluteFill, lift]} pointerEvents="box-none">
        <Sheep x={54} y={262} size={190} mood={mood} />
      </Animated.View>
      <FrontHill />
      <Say line={line} x={44} y={136} w={211} h={116} tail="down" center size={14} lineHeight={18} />

      <Box x={18} w={263} style={{ bottom: 10 * u }}>
        <View style={{ opacity: ready ? 1 : 0 }} pointerEvents={ready ? 'auto' : 'none'}>
          <DockButton testID="hi" label="Hi, Woolly!" ready={ready} onPress={() => goNext()} />
        </View>
        <View style={{ marginTop: 10 * u, alignItems: 'center' }}>
          <TextLink
            testID="have-account"
            label="I already have an account"
            size={11}
            color={ss.stepInk}
            onPress={() => router.push('/sign-in')}
          />
          <TextLink
            testID="have-code"
            label="I have an invite code"
            size={11}
            color={ss.stepInk}
            onPress={() => router.push(stepHref('join'))}
          />
        </View>
      </Box>
    </Stage>
  )
}
