import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { barFill } from '../../lib/bar-fill'
import { WEEKLY_QUESTS, type QuestState } from '../../lib/quests'
import { IN_BAG, rewardsOf, useRewardState, weeklyCount, type Reward } from '../../lib/rewards'
import { SeedIcon } from '../ui/SeedIcon'
import { Box, QuestGlyph, Rise, Slab, Txt } from './parts'
import { qc } from '../../theme/quests'

/** Weekly tab: three 275 x 68 cards, 8 apart, what all three give together, and the reset note. */
export function WeeklyBody({ state, now }: { state: QuestState; now: Date }) {
  const u = useDesignScale()
  const rewards = useRewardState()
  const { weekly, allWeekly } = rewardsOf(rewards, now)
  const counts = WEEKLY_QUESTS.map((q) => weeklyCount(rewards, state, q.id, now))
  const finished = WEEKLY_QUESTS.filter((q, i) => counts[i] >= q.target).length
  return (
    <View style={{ marginHorizontal: 12 * u, paddingTop: 6 * u, gap: 8 * u }}>
      {WEEKLY_QUESTS.map((q, i) => {
        const n = counts[i],
          reward = weekly[q.id],
          given = rewards.on && n >= q.target
        return (
          <Rise key={q.id} testID={`weekly-${q.id}`} index={i + 3}>
            <Slab w={275} h={68} radius={14} bg={qc.white} edge={qc.cardEdge} lift={2}>
              <View
                accessible
                accessibilityLabel={`${q.title}, ${n} of ${q.target}, reward ${reward.words}${given ? `. ${IN_BAG}` : ''}`}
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
                    numberOfLines={given ? 1 : 2}
                    fit
                  >
                    {q.title}
                  </Txt>
                  {given && (
                    <Txt size={8.5} weight={600} color={qc.note} numberOfLines={1} fit>
                      {IN_BAG}
                    </Txt>
                  )}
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
                    style={[{ backgroundColor: qc.green }, barFill(n / q.target, 10 * u)]}
                  />
                </Box>
                <Box style={{ right: 9 * u, top: (reward.name ? 12 : 20) * u }}>
                  <Slab
                    testID={`weekly-${q.id}-reward`}
                    w={52}
                    h={28}
                    radius={10}
                    bg={qc.button}
                    edge={qc.buttonEdge}
                    lift={3}
                  >
                    <View
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 2 * u,
                      }}
                    >
                      <Txt size={10} weight={600} color={qc.buttonText}>
                        {reward.n}
                      </Txt>
                      <SeedIcon crop={reward.k} size={13 * u} />
                    </View>
                  </Slab>
                </Box>
                {!!reward.name && (
                  <Box style={{ right: 4 * u, top: 47 * u, width: 62 * u }}>
                    <Txt
                      size={7.5}
                      weight={600}
                      color={qc.muted}
                      numberOfLines={1}
                      fit
                      style={{ textAlign: 'center' }}
                    >
                      {reward.name}
                    </Txt>
                  </Box>
                )}
              </View>
            </Slab>
          </Rise>
        )
      })}
      {allWeekly && <AllThree reward={allWeekly} finished={finished} />}
      <Rise index={7} style={{ marginTop: 6 * u }}>
        <Txt
          testID="weekly-footer"
          size={9.5}
          weight={600}
          color={qc.note}
          style={{ textAlign: 'center' }}
        >
          Weekly quests reset on Sunday evening
        </Txt>
      </Rise>
    </View>
  )
}

function AllThree({ reward, finished }: { reward: Reward; finished: number }) {
  const u = useDesignScale()
  const done = finished === WEEKLY_QUESTS.length
  const sub = done ? IN_BAG : `${finished} of ${WEEKLY_QUESTS.length} done`
  return (
    <Rise testID="weekly-all" index={6}>
      <Slab w={275} h={48} radius={14} bg={done ? qc.doneBg : qc.white} edge={qc.cardEdge} lift={2}>
        <View
          accessible
          accessibilityLabel={`All three, ${sub}, reward ${reward.words}`}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12 * u,
            paddingHorizontal: 12 * u,
          }}
        >
          <SeedIcon crop={reward.k} size={32 * u} />
          <View style={{ flex: 1 }}>
            <Txt size={11} weight={600} color={qc.text} numberOfLines={1} fit>
              {`All three: ${reward.words}`}
            </Txt>
            <Txt size={8.5} weight={500} color={qc.pillText} numberOfLines={1} fit>
              {sub}
            </Txt>
          </View>
        </View>
      </Slab>
    </Rise>
  )
}
