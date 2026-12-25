import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { WEEKLY_QUESTS, weeklyProgress, type QuestState } from '../../lib/quests'
import { SeedIcon } from '../ui/SeedIcon'
import { Box, QuestGlyph, Slab, Txt } from './parts'
import { qc } from '../../theme/quests'

/** Weekly tab: three 275 x 68 cards from y 212 (8 apart) and the reset note at y 446. */
export function WeeklyBody({ state }: { state: QuestState }) {
  const u = useDesignScale()
  return (
    <>
      {WEEKLY_QUESTS.map((q, i) => {
        const n = weeklyProgress(state, q.id)
        return (
          <Box
            key={q.id}
            testID={`weekly-${q.id}`}
            x={12}
            y={212 + i * 76}
            w={275}
            h={68}
            rise={i + 3}
          >
            <Slab w={275} h={68} radius={14} bg={qc.white} edge={qc.cardEdge} lift={2}>
              <View
                accessible
                accessibilityLabel={`${q.title}, ${n} of ${q.target}, reward ${q.seeds} seeds`}
                accessibilityValue={{ min: 0, max: q.target, now: n }}
                style={{ flex: 1 }}
              >
                <Box
                  testID={`weekly-${q.id}-tile`}
                  x={10}
                  y={18}
                  w={32}
                  h={32}
                  style={{
                    borderRadius: 11 * u,
                    backgroundColor: q.tile,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <QuestGlyph icon={q.icon} />
                </Box>
                <Box x={52} y={9} style={{ right: 64 * u }}>
                  <Txt
                    testID={`weekly-${q.id}-title`}
                    size={11}
                    weight={600}
                    color={qc.text}
                    lineHeight={13}
                    numberOfLines={2}
                    fit
                  >
                    {q.title}
                  </Txt>
                </Box>
                <Box
                  testID={`weekly-${q.id}-bar`}
                  x={52}
                  style={{
                    right: 64 * u,
                    bottom: 10 * u,
                    height: 10 * u,
                    borderRadius: 9 * u,
                    backgroundColor: qc.track,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    testID={`weekly-${q.id}-fill`}
                    style={{
                      width: `${(n / q.target) * 100}%`,
                      height: '100%',
                      borderRadius: 9 * u,
                      backgroundColor: qc.green,
                    }}
                  />
                </Box>
                <Box style={{ right: 9 * u, top: 20 * u }}>
                  <Slab
                    testID={`weekly-${q.id}-reward`}
                    w={52}
                    h={28}
                    radius={10}
                    bg={qc.button}
                    edge={qc.buttonEdge}
                    lift={3}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 * u }}>
                      <Txt size={10} weight={600} color={qc.buttonText}>
                        {q.seeds}
                      </Txt>
                      <SeedIcon size={13 * u} />
                    </View>
                  </Slab>
                </Box>
              </View>
            </Slab>
          </Box>
        )
      })}
      <Box x={12} y={446} w={275} rise={6}>
        <Txt
          testID="weekly-footer"
          size={9.5}
          weight={600}
          color={qc.note}
          style={{ textAlign: 'center' }}
        >
          Weekly quests reset on Sunday evening
        </Txt>
      </Box>
    </>
  )
}
