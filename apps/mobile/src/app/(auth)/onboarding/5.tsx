/**
 * 5 · Lesson 3/3: say it back. Hold the ring for 1.5 s; letting go drains it; it ends on "Amen".
 * See docs/specs/onboarding.md → "5 · Lesson: say it back".
 */
import { useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { HoldRing } from '../../../components/onboarding/HoldRing'
import { LessonHeader } from '../../../components/onboarding/LessonHeader'
import { Say, SheepSays } from '../../../components/onboarding/Say'
import { Screen } from '../../../components/onboarding/Screen'
import { Sheep } from '../../../components/onboarding/Sheep'
import { useScript } from '../../../components/onboarding/useScript'
import { VerseCard } from '../../../components/onboarding/VerseCard'
import { Txt } from '../../../components/quests/parts'
import { haptic } from '../../../components/ui/haptics'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { lessonExitHref } from '../../../lib/onboarding-flow'
import { LESSON_REF } from '../../../lib/onboarding-lesson'
import type { SheepMood } from '../../../lib/rive-contract'
import { feedback } from '../../../lib/session-feedback'
import { oc } from '../../../theme/onboarding'
import { useDesignScale } from '../../../hooks/use-design-scale'

const HELLO = 'Close your eyes. I’ll keep watch, baa.'

export default function LessonSay() {
  const u = useDesignScale()
  const router = useRouter()
  const { goNext } = useOnboardingNav()
  const [line, setLine] = useState(HELLO)
  const [mood, setMood] = useState<SheepMood>('sleepy')
  const at = useScript(() => undefined)

  return (
    <Screen haveAccount header={<LessonHeader n={3} onClose={() => router.dismissTo(lessonExitHref())} />} gap={14}>
      <SheepSays sheep={<Sheep size={92} mood={mood} />}>
        <Say line={line} />
      </SheepSays>
      <VerseCard>
        <Txt size={15} weight={600} lineHeight={23} color={oc.verseInk} style={{ textAlign: 'center' }}>
          “For God so loved the world, that he gave his only begotten Son…”
        </Txt>
        <Txt size={9} weight={700} color={oc.credit} style={{ letterSpacing: 0.8 * u, textAlign: 'center' }}>
          {LESSON_REF}
        </Txt>
      </VerseCard>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14 * u }}>
        <HoldRing
          onStart={() => {
            setMood('sleepy')
            setLine(HELLO)
          }}
          onRelease={() => {
            setMood('curious')
            setLine('Keep holding. I’m right here.')
          }}
          onDone={() => {
            feedback('hold-complete')
            haptic.success()
            setMood('proud')
            setLine('Beautiful. That’s a whole lesson!')
            at(1400, () => goNext())
          }}
        />
        <Txt size={10.5} weight={600} color={oc.hint} style={{ textAlign: 'center' }}>
          Keep holding while you say it, out loud or in your heart.
        </Txt>
      </View>
    </Screen>
  )
}
