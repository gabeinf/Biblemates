/**
 * 5 · Lesson 3/3: say it back. Hold the ring for 1.5 s; letting go drains it; it ends on "Amen".
 * See docs/specs/onboarding.md → "5 · Lesson: say it back".
 */
import { useState } from 'react'
import { useRouter } from 'expo-router'
import { HoldRing } from '../../../components/onboarding/HoldRing'
import { LessonHeader } from '../../../components/onboarding/LessonHeader'
import { Say } from '../../../components/onboarding/Say'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Stage } from '../../../components/onboarding/Stage'
import { useScript } from '../../../components/onboarding/useScript'
import { VerseCard } from '../../../components/onboarding/VerseCard'
import { Box, Txt } from '../../../components/quests/parts'
import { haptic } from '../../../components/ui/haptics'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { getDraft } from '../../../lib/onboarding-draft'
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
    <Stage>
      <LessonHeader n={3} onClose={() => router.dismissTo(lessonExitHref(getDraft().path))} />
      <Sheep x={6} y={50} size={92} mood={mood} />
      <Say line={line} x={100} y={62} w={182} />
      <VerseCard y={164} h={118}>
        <Txt size={15} weight={600} lineHeight={23} color={oc.verseInk} style={{ textAlign: 'center' }}>
          “For God so loved the world, that he gave his only begotten Son…”
        </Txt>
        <Box x={0} w={271} style={{ bottom: 10 * u, alignItems: 'center' }}>
          <Txt size={9} weight={700} color={oc.credit} style={{ letterSpacing: 0.8 * u }}>
            {LESSON_REF}
          </Txt>
        </Box>
      </VerseCard>
      <Box x={74.5} y={303} w={150}>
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
      </Box>
      <Box x={20} y={456} w={259}>
        <Txt size={10.5} weight={600} color={oc.hint} style={{ textAlign: 'center' }}>
          Keep holding while you say it, out loud or in your heart.
        </Txt>
      </Box>
    </Stage>
  )
}
