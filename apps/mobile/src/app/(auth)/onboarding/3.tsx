/**
 * 3 · Lesson 1/3: read. John 3:16 (KJV) fades in line by line. See docs/specs/onboarding.md → "3 · Lesson: read".
 */
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { LessonHeader } from '../../../components/onboarding/LessonHeader'
import { Say, SheepSays } from '../../../components/onboarding/Say'
import { Screen } from '../../../components/onboarding/Screen'
import { Sheep } from '../../../components/onboarding/Sheep'
import { useScript } from '../../../components/onboarding/useScript'
import { RefPill, VerseCard } from '../../../components/onboarding/VerseCard'
import { Txt } from '../../../components/quests/parts'
import { DockButton } from '../../../components/session/parts'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { lessonExitHref } from '../../../lib/onboarding-flow'
import { LESSON_VERSION, READ_FIRST_MS, READ_STEP_MS, VERSE_LINES } from '../../../lib/onboarding-lesson'
import type { SheepMood } from '../../../lib/rive-contract'
import { oc } from '../../../theme/onboarding'

/** One line of the verse: dim until it is its turn, then it fades to full. */
function Line({ on, children }: { on: boolean; children: string }) {
  const reduce = useReducedMotion()
  const p = useSharedValue(on ? 1 : 0)
  useEffect(() => {
    p.set(withTiming(on ? 1 : 0, { duration: reduce ? 0 : 500 }))
  }, [on, p, reduce])
  const anim = useAnimatedStyle(() => ({ opacity: 0.22 + 0.78 * p.get() }))
  return (
    <Animated.View style={anim}>
      <Txt size={17} weight={600} lineHeight={26} color={oc.verseInk}>
        {children}
      </Txt>
    </Animated.View>
  )
}

const HELLO = 'Let’s try a tiny lesson together. This is the most famous verse, baa.'

export default function LessonRead() {
  const u = useDesignScale()
  const router = useRouter()
  const { goNext } = useOnboardingNav()
  const [shown, setShown] = useState(0)
  const [line, setLine] = useState(HELLO)
  const [mood, setMood] = useState<SheepMood>('encouraging')
  const ready = shown >= VERSE_LINES.length

  useScript((at) => {
    setShown(0)
    setLine(HELLO)
    setMood('encouraging')
    VERSE_LINES.forEach((_, i) =>
      at(READ_FIRST_MS + i * READ_STEP_MS, () => {
        setShown(i + 1)
        if (i === 1) setMood('thinking')
        if (i === VERSE_LINES.length - 1) {
          setLine('Read it slowly. Ready? Now you try a few words.')
          setMood('proud')
        }
      }),
    )
  })

  return (
    <Screen haveAccount
      header={<LessonHeader n={1} onClose={() => router.dismissTo(lessonExitHref())} />}
      gap={14}
      footer={<DockButton testID="read" label="I read it" ready={ready} onPress={() => goNext()} />}
    >
      <SheepSays sheep={<Sheep size={92} mood={mood} />}>
        <Say line={line} />
      </SheepSays>
      <VerseCard>
        <RefPill />
        <View testID="verse">
          {VERSE_LINES.map((l, i) => (
            <Line key={l} on={i < shown}>
              {l}
            </Line>
          ))}
        </View>
        <Txt size={9} weight={700} color={oc.credit} style={{ letterSpacing: 0.8 * u }}>
          {LESSON_VERSION}
        </Txt>
      </VerseCard>
    </Screen>
  )
}
