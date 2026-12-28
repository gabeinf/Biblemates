/**
 * 1 · Peek. The sheep pops up over the hill and says hello. Then "Hi, Woolly!", or a way out for people who already have
 * an account. See docs/specs/onboarding.md → "1 · Peek".
 */
import { useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { Meadow } from '../../../components/onboarding/Meadow'
import { Say } from '../../../components/onboarding/Say'
import { Screen, useVScale } from '../../../components/onboarding/Screen'
import { Sheep } from '../../../components/onboarding/Sheep'
import { useScript } from '../../../components/onboarding/useScript'
import { OutlinedTitle } from '../../../components/ui/OutlinedTitle'
import { DockButton, TextLink } from '../../../components/session/parts'
import { haptic } from '../../../components/ui/haptics'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import type { SheepMood } from '../../../lib/rive-contract'
import { ss } from '../../../theme/session'

/** How far the sheep sits below its spot while it hides behind the hill (reference px). */
const HIDDEN = 168

export default function Peek() {
  const u = useDesignScale()
  const v = useVScale()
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
    <Screen
      bg={<Meadow />}
      hill
      scroll={false}
      footer={
        <>
          <View style={{ opacity: ready ? 1 : 0 }} pointerEvents={ready ? 'auto' : 'none'}>
            <DockButton testID="hi" label="Hi, Woolly!" ready={ready} onPress={() => goNext()} />
          </View>
          <View style={{ alignItems: 'center' }}>
            <TextLink
              testID="have-account"
              label="I already have an account"
              size={11}
              color={ss.stepInk}
              onPress={() => router.navigate('/sign-in')}
            />
          </View>
        </>
      }
    >
      <View style={{ alignItems: 'center', paddingTop: 26 * u }}>
        <OutlinedTitle size={27} center>BIBLEMATES</OutlinedTitle>
      </View>
      <View style={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 26 * u }}>
        <Say line={line} tail="down" center size={14} lineHeight={18} />
        <Animated.View style={lift}>
          <Sheep size={190 * v} mood={mood} />
        </Animated.View>
      </View>
    </Screen>
  )
}
