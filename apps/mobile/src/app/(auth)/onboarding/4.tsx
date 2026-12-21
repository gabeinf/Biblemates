/**
 * 4 · Lesson 2/3: fill the blanks. Tap the missing words of John 3:16. See docs/specs/onboarding.md → "4 · Lesson: blanks".
 */
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { LessonHeader } from '../../../components/onboarding/LessonHeader'
import { Say } from '../../../components/onboarding/Say'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Stage } from '../../../components/onboarding/Stage'
import { useScript } from '../../../components/onboarding/useScript'
import { RefPill, VerseCard } from '../../../components/onboarding/VerseCard'
import { Box, Txt } from '../../../components/quests/parts'
import { DockButton, WEB_NO_SELECT } from '../../../components/session/parts'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { getDraft } from '../../../lib/onboarding-draft'
import { lessonExitHref } from '../../../lib/onboarding-flow'
import { feedback } from '../../../lib/session-feedback'
import {
  BLANKS,
  BLANK_TEXT,
  NBSP,
  blanksDone,
  pickWord,
  startBlanks,
} from '../../../lib/onboarding-lesson'
import type { SheepMood } from '../../../lib/rive-contract'
import { oc } from '../../../theme/onboarding'
import { ss } from '../../../theme/session'

const ASK = 'Tap the missing words. You’ve got this!'

/** A word to tap. A wrong one flashes red and shakes. */
function Chip({ label, wrong, n, onPress }: { label: string; wrong: boolean; n: number; onPress: () => void }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const x = useSharedValue(0)
  useEffect(() => {
    if (!wrong || reduce) return
    x.set(
      withSequence(
        withTiming(-6, { duration: 80 }),
        withTiming(6, { duration: 80 }),
        withTiming(-4, { duration: 80 }),
        withTiming(3, { duration: 80 }),
        withTiming(0, { duration: 80 }),
      ),
    )
  }, [n, wrong, reduce, x])
  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * u }] }))
  return (
    <Animated.View style={[{ flex: 1 }, anim]}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 3 * u,
          bottom: -3 * u,
          borderRadius: 13 * u,
          backgroundColor: wrong ? oc.chipNoEdge : oc.chipEdge,
        }}
      />
      <Pressable
        testID={`word-${label}`}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          height: 44 * u,
          borderRadius: 13 * u,
          backgroundColor: wrong ? oc.chipNo : ss.white,
          alignItems: 'center',
          justifyContent: 'center',
          ...WEB_NO_SELECT,
        }}
      >
        <Txt size={12.5} weight={700} color={ss.ink}>
          {label}
        </Txt>
      </Pressable>
    </Animated.View>
  )
}

export default function LessonBlanks() {
  const u = useDesignScale()
  const router = useRouter()
  const { goNext } = useOnboardingNav()
  const [blanks, setBlanks] = useState(startBlanks)
  const [line, setLine] = useState(ASK)
  const [mood, setMood] = useState<SheepMood>('thinking')
  const [wrong, setWrong] = useState<{ word: string; n: number } | null>(null)
  const { now } = blanks
  const done = blanksDone(blanks)

  const at = useScript(() => undefined)

  const tap = (word: string) => {
    const r = pickWord(blanks, word)
    if (r.result === 'ignored') return
    setMood(r.mood)
    setLine(r.say)
    if (r.result === 'wrong') {
      feedback('wrong')
      setWrong({ word, n: (wrong?.n ?? 0) + 1 })
      at(1300, () => setMood('thinking'))
      return
    }
    feedback('correct')
    setWrong(null)
    setBlanks(r.state)
    if (r.done) {
      at(900, () => {
        setLine('Now say it back to Him.')
        setMood('proud')
      })
    } else at(1600, () => setMood('thinking'))
  }

  const blank = (k: number) => {
    const filled = k < now
    return (
      <View
        key={`b${k}`}
        testID={k === now ? 'blank-now' : `blank-${k}`}
        accessible
        accessibilityLabel={filled ? `Blank ${k + 1}: ${BLANKS[k].ok}` : `Blank ${k + 1}, empty`}
        style={{
          minWidth: 74 * u,
          height: 24 * u,
          marginHorizontal: 2 * u,
          marginBottom: 3 * u,
          borderBottomWidth: 3 * u,
          borderColor: filled ? ss.ok : k === now ? oc.blankNowEdge : ss.blank,
          backgroundColor: filled ? ss.blankOn : k === now ? oc.blankNow : undefined,
          borderTopLeftRadius: (filled ? 8 : k === now ? 8 : 0) * u,
          borderTopRightRadius: (filled ? 8 : k === now ? 8 : 0) * u,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Txt size={15} weight={700} color={ss.blankInk}>
          {filled ? BLANKS[k].ok : NBSP}
        </Txt>
      </View>
    )
  }

  return (
    <Stage>
      <LessonHeader n={2} onClose={() => router.dismissTo(lessonExitHref(getDraft().path))} />
      <Sheep x={6} y={50} size={92} mood={mood} />
      <Say line={line} x={100} y={62} w={182} />
      <VerseCard y={164} h={250}>
        <RefPill />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 12 * u }} testID="sentence">
          {BLANK_TEXT.flatMap((text, k) => [
            ...text
              .split(/(\s+)/)
              .filter((w) => w.trim())
              .map((w, j) => (
                <Txt key={`${k}-${j}`} size={15} weight={600} lineHeight={30} color={oc.verseInk}>
                  {w + ' '}
                </Txt>
              )),
            ...(k < BLANKS.length ? [blank(k)] : []),
          ])}
        </View>
      </VerseCard>
      {!done && (
        <Box x={14} y={424} w={271} style={{ flexDirection: 'row', gap: 8 * u }}>
          {BLANKS[now].opts.map((o) => (
            <Chip
              key={`${now}-${o}`}
              label={o}
              wrong={wrong?.word === o}
              n={wrong?.word === o ? wrong.n : 0}
              onPress={() => tap(o)}
            />
          ))}
        </Box>
      )}
      <Box x={18} w={263} style={{ bottom: 26 * u }}>
        <DockButton testID="next" label="Next" ready={done} onPress={() => goNext()} />
      </Box>
    </Stage>
  )
}
