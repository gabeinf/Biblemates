import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import {
  useCircle,
  useCompletions,
  useDayReflections,
  useEncourage,
  useSharedStreak,
} from '../../../hooks/queries'
import { useUserId } from '../../../hooks/use-auth-context'
import { circleNow } from '../../../lib/circle-people'
import { isDayDone } from '../../../lib/study-day'
import { space } from '../../../theme'
import { NudgeSheet } from '../../NudgeSheet'
import { AppText, Card, Chibi, ChunkyButton, Reveal, type ChibiMood } from '../../ui'
import { Avatar } from '../../ui/legacy'
import type { StepProps } from './types'

/** Accountability beat: who finished, the circle's answers, a prayer nudge, or the invite code when solo. */
export function TogetherStep({ day, circleStudy, members, onReady }: StepProps) {
  const userId = useUserId()
  const circle = useCircle()
  const completions = useCompletions(circleStudy.id)
  const reflections = useDayReflections(circleStudy.id, day.day_number)
  const encourage = useEncourage()
  const [nudged, setNudged] = useState<string | null>(null)

  useEffect(() => {
    onReady(true)
  }, [onReady])

  const done = completions.data ?? []
  // whom the day waits for is the server's to say; here only who finished this study day
  const people = useSharedStreak().data?.people
  const now = circleNow(
    members.map((m) => ({
      ...people?.find((p) => p.id === m.user_id),
      id: m.user_id,
      name: m.profile?.display_name ?? null,
      in: isDayDone(done, m.user_id, day.day_number),
    })),
    userId,
  )
  const waiting = now.seats.filter((s) => !s.you && s.state === 'open')
  const nameOf = (id: string) => now.seats.find((s) => s.id === id)?.label ?? 'A friend'
  // Only circle-visible answers, never private ones or my own.
  const answers = (reflections.data ?? []).filter(
    (r) => r.visibility === 'circle' && r.user_id !== userId,
  )
  const { solo } = now
  const mood: ChibiMood = solo ? 'idle' : waiting.length === 0 ? 'cheer' : 'think'

  return (
    <View style={styles.root}>
      <Chibi
        mood={mood}
        sheep="encouraging"
        size={96}
        message={
          mood === 'think'
            ? `Waiting on ${waiting.map((s) => s.label).join(', ')}`
            : undefined
        }
      />
      {solo && circle.open !== false ? (
        <Card>
          <AppText variant="headline">Invite a friend</AppText>
          <AppText variant="body" color="textSecondary">
            Share this code:
          </AppText>
          <AppText variant="title" accessibilityLabel={`Invite code ${circle.invite_code}`}>
            {circle.invite_code}
          </AppText>
        </Card>
      ) : (
        <>
          <View style={styles.row}>
            {members
              .filter((m) => m.user_id === userId || isDayDone(done, m.user_id, day.day_number))
              .map((m) => (
                <View key={m.user_id} style={styles.person}>
                  <Avatar name={m.profile?.display_name} uri={m.profile?.avatar_url} size={44} />
                  <AppText variant="caption">{nameOf(m.user_id)}</AppText>
                </View>
              ))}
          </View>
          {answers.map((r, i) => (
            <Reveal key={r.id} delay={i * 80}>
              <Card>
                <AppText variant="label" color="textSecondary">
                  {nameOf(r.user_id)}
                </AppText>
                <AppText variant="body">{r.body}</AppText>
              </Card>
            </Reveal>
          ))}
          {waiting.map((m) => {
            const name = m.label
            return (
              <ChunkyButton
                key={m.id}
                variant="secondary"
                label={`Pray for ${name}`}
                loading={encourage.isPending && encourage.variables?.toUser === m.id}
                onPress={() =>
                  encourage.mutate(
                    { circleId: circleStudy.circle_id, toUser: m.id, kind: 'praying' },
                    { onSuccess: () => setNudged(name) },
                  )
                }
              />
            )
          })}
        </>
      )}
      <NudgeSheet name={nudged} onClose={() => setNudged(null)} />
    </View>
  )
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  person: { alignItems: 'center', gap: space.xxs },
})
