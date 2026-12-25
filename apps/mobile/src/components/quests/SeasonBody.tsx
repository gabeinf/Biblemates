import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { SEASON, seasonProgress, type QuestState } from '../../lib/quests'
import { Box, Rise, Slab, Txt } from './parts'
import { qc } from '../../theme/quests'

/** Season tab: the blue event card (275 x 118) and the footer note. */
export function SeasonBody({
  state,
  now,
  onViewEvent,
}: {
  state: QuestState
  now: Date
  onViewEvent: () => void
}) {
  const u = useDesignScale()
  const p = seasonProgress(state, now)
  return (
    <View style={{ marginHorizontal: 12 * u, paddingTop: 6 * u, gap: 14 * u }}>
      <Rise testID="season-card" index={3}>
        <Slab w={275} h={118} radius={14} bg={qc.night} edge={qc.cardEdge} lift={2}>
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
            style={{
              right: 14 * u,
              bottom: 44 * u,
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
              style={{
                width: `${p.fraction * 100}%`,
                height: '100%',
                borderRadius: 9 * u,
                backgroundColor: qc.yellow,
              }}
            />
          </Box>
          <Box x={14} style={{ right: 14 * u, bottom: 10 * u, height: 28 * u }}>
            <Slab
              w={247}
              h={28}
              radius={10}
              bg={qc.blue}
              edge={qc.blueEdge}
              lift={3}
              onPress={onViewEvent}
              label="View Event"
              testID="season-button"
            >
              <Txt size={10} weight={600} color={qc.white} numberOfLines={1} fit>
                View Event
              </Txt>
            </Slab>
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
