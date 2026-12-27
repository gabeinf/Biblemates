import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { barFill } from '../../lib/bar-fill'
import { SEASON, seasonProgress, type QuestState } from '../../lib/quests'
import { Box, Rise, Slab, Txt } from './parts'
import { qc } from '../../theme/quests'

/** What comes next: on its own between two seasons, below the road when one follows the other. */
export function SeasonNote({ text }: { text: string }) {
  const u = useDesignScale()
  return (
    <Rise testID="season-note" index={3} style={{ marginHorizontal: 12 * u, paddingTop: 6 * u }}>
      <Slab w={275} h={78} radius={14} bg={qc.night} edge={qc.cardEdge} lift={2}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 * u }}>
          <Txt size={12} weight={600} color={qc.white} style={{ textAlign: 'center' }}>
            {text}
          </Txt>
        </View>
      </Slab>
    </Rise>
  )
}

/**
 * The Season tab without a road (SeasonRoad.tsx): the quiet time between two seasons, or the first season's blue card with
 * the phone's own count, on a server that has no seasons yet.
 */
export function SeasonBody({
  state,
  now,
  card,
  soon,
}: {
  state: QuestState
  now: Date
  card: boolean
  /** Which season begins in the next days, if one does. */
  soon?: string | null
}) {
  const u = useDesignScale()
  const p = seasonProgress(state, now)
  if (!card) return <SeasonNote text={soon ?? 'The next season is on its way'} />
  return (
    <View style={{ marginHorizontal: 12 * u, paddingTop: 6 * u, gap: 14 * u }}>
      <Rise testID="season-card" index={3}>
        <Slab w={275} h={78} radius={14} bg={qc.night} edge={qc.cardEdge} lift={2}>
          <Box x={14} y={12} style={{ right: 14 * u }}>
            <Txt
              testID="season-title"
              size={13}
              weight={700}
              color={qc.white}
              numberOfLines={1}
              fit
            >
              {SEASON.title}
            </Txt>
          </Box>
          <Box x={14} y={34}>
            <Txt
              testID="season-meta"
              size={9.5}
              weight={500}
              color={qc.seasonSub}
              numberOfLines={1}
              fit
            >
              {`${p.daysLeft}d ${p.hoursLeft}h left · stop ${p.stop} of ${SEASON.stops}`}
            </Txt>
          </Box>
          <Box
            testID="season-bar"
            x={14}
            y={56}
            style={{
              right: 14 * u,
              height: 10 * u,
              borderRadius: 9 * u,
              backgroundColor: qc.seasonTrack,
              overflow: 'hidden',
            }}
          >
            <View
              testID="season-fill"
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={`${SEASON.title}, stop ${p.stop} of ${SEASON.stops}`}
              accessibilityValue={{ min: 0, max: SEASON.stops, now: p.stop }}
              style={[{ backgroundColor: qc.yellow }, barFill(p.fraction, 10 * u)]}
            />
          </Box>
        </Slab>
      </Rise>
      <Rise index={4}>
        <Txt
          testID="season-footer"
          size={9.5}
          weight={600}
          color={qc.note}
          style={{ textAlign: 'center' }}
        >
          New season stops unlock as the flock keeps walking
        </Txt>
      </Rise>
    </View>
  )
}
