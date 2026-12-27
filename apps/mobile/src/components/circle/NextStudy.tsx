import { useState } from 'react'
import { View } from 'react-native'
import { useAppConfig, useCircleStudy, useMembers } from '../../hooks/queries'
import { useUserId } from '../../hooks/use-auth-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { firstName } from '../../lib/circle-fire'
import { isOver, startsLine } from '../../lib/study-day'
import { cc } from '../../theme/circle'
import { Txt } from '../quests/parts'
import { NextStudySheet } from '../study/Sheets'
import { CardShell, GREEN, PlateButton } from './parts'

/** On the Circle tab from the study's last day until the next one begins: what was finished, and who picks what comes. */
export function NextStudy({ circleId }: { circleId: string }) {
  const u = useDesignScale()
  const me = useUserId()
  const cs = useCircleStudy(circleId).data
  const owner = useMembers(circleId).data?.find((m) => m.role === 'owner')
  const known = !!useAppConfig() // it came with the picking: a server without one lacks the other
  const [picking, setPicking] = useState(false)
  if (!known || !cs || !(isOver(cs) || cs.next)) return null
  return (
    <View style={{ marginBottom: 8 * u }}>
      <CardShell testID="next-study">
        <View style={{ gap: 7 * u, paddingVertical: 10 * u, paddingHorizontal: 12 * u }}>
          {isOver(cs) && (
            <Txt size={11.5} weight={700} lineHeight={15} color={cc.title}>
              You finished {cs.study.title} together.
            </Txt>
          )}
          {cs.next ? (
            <Txt size={10.5} weight={600} lineHeight={14} color={cc.body}>
              {startsLine(cs.next)}
            </Txt>
          ) : owner?.user_id === me ? (
            <PlateButton
              {...GREEN}
              style={{ alignSelf: 'flex-start', marginBottom: 3 * u }}
              label="Pick the next study"
              onPress={() => setPicking(true)}
            />
          ) : (
            owner && (
              <Txt size={10.5} weight={600} lineHeight={14} color={cc.body}>
                {firstName(owner.profile?.display_name ?? null)} is choosing the next one.
              </Txt>
            )
          )}
        </View>
      </CardShell>
      <NextStudySheet visible={picking && !cs.next} onClose={() => setPicking(false)} cs={cs} />
    </View>
  )
}
