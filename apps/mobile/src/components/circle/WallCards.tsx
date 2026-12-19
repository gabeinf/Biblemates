import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { firstName, type PraiseCard, type PrayerCard } from '../../lib/circle-fire'
import { cc } from '../../theme/circle'
import { Box, Rise, Txt } from '../quests/parts'
import { CardShell, PlateButton, SheepHead } from './parts'
import { memberTint } from './MembersRow'

/** Up to three stacked small heads (17 px, overlapping 5) and the caption beside them. */
function Who({
  heads,
  caption,
  testID,
}: {
  heads: readonly number[]
  caption: string
  testID: string
}) {
  const u = useDesignScale()
  return (
    <View
      style={{
        position: 'absolute',
        left: 12 * u,
        bottom: 9 * u,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4 * u,
      }}
    >
      <View style={{ flexDirection: 'row' }}>
        {heads.map((t, i) => (
          <View key={i} style={{ marginRight: -5 * u }}>
            <SheepHead size={17 * u} tint={memberTint(t)} />
          </View>
        ))}
      </View>
      <Txt
        testID={testID}
        size={8.5}
        weight={600}
        color={cc.muted}
        style={{ marginLeft: (heads.length > 1 ? 7 : 0) * u }}
        numberOfLines={1}
      >
        {caption}
      </Txt>
    </View>
  )
}

/** Prayer wall card (reference top 384, h 92): the newest request you have not prayed for, and "I prayed". */
export function PrayerWallCard({
  top,
  rise,
  prayer,
  done,
  seeds,
  headTints,
  onPray,
}: {
  top: number
  rise: number
  prayer: PrayerCard
  done: boolean
  /** Seeds the quest paid for this tap, shown as "+5"; 0 when the daily quest was already done. */
  seeds: number
  headTints: readonly number[]
  onPray: () => void
}) {
  const u = useDesignScale()
  const author = firstName(prayer.authorName)
  return (
    <Rise
      index={rise}
      style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
      pointerEvents="box-none"
    >
      <CardShell testID="card-prayer" top={top} height={92}>
        <Box x={12} y={9}>
          <Txt testID="prayer-title" size={11.5} weight={700} color={cc.title}>
            Prayer wall
          </Txt>
        </Box>
        {prayer.newCount > 0 && (
          <View
            testID="new-tag"
            style={{
              position: 'absolute',
              right: 10 * u,
              top: 9 * u,
              borderRadius: 99,
              backgroundColor: cc.tag,
              paddingVertical: 1 * u,
              paddingHorizontal: 7 * u,
            }}
          >
            <Txt size={8} weight={700} color={cc.white}>{`${prayer.newCount} new`}</Txt>
          </View>
        )}
        <Box x={12} y={28} w={251} h={26}>
          <Txt
            testID="prayer-body"
            size={10.5}
            weight={500}
            color={cc.body}
            lineHeight={13}
            fit
            numberOfLines={2}
          >
            {prayer.body}
          </Txt>
        </Box>
        <Who
          testID="prayer-who"
          heads={headTints}
          caption={`${author} · ${prayer.prayedCount} prayed`}
        />
        <PlateButton
          testID="pray-button"
          style={{ position: 'absolute', right: 9 * u, bottom: 8 * u }}
          label={done ? (seeds > 0 ? `Prayed  +${seeds}` : 'Prayed') : 'I prayed'}
          face={done ? cc.prayDone : cc.pray}
          edge={done ? cc.prayDoneEdge : cc.prayEdge}
          color={done ? cc.prayDoneText : cc.white}
          disabled={done}
          accessibilityLabel={done ? `Prayed for ${author}` : `I prayed for ${author}`}
          accessibilityHint={done ? undefined : `Tells ${author} you prayed`}
          onPress={onPray}
        />
      </CardShell>
    </Rise>
  )
}

/** Cheer card (reference top 484, h 72): the newest answered prayer, and "Cheer". */
export function CheerCard({
  top,
  rise,
  praise,
  done,
  headTint,
  onCheer,
}: {
  top: number
  rise: number
  praise: PraiseCard
  done: boolean
  headTint: number
  onCheer: () => void
}) {
  const u = useDesignScale()
  const author = firstName(praise.authorName)
  return (
    <Rise
      index={rise}
      style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
      pointerEvents="box-none"
    >
      <CardShell testID="card-cheer" top={top} height={72}>
        <Box x={12} y={11} w={173} h={26}>
          <Txt
            testID="praise-body"
            size={10.5}
            weight={500}
            color={cc.body}
            lineHeight={13}
            fit
            numberOfLines={2}
          >
            {praise.body}
          </Txt>
        </Box>
        <Who
          testID="cheer-who"
          heads={[headTint]}
          caption={`${author} · ${praise.cheerCount} cheers`}
        />
        <PlateButton
          testID="cheer-button"
          style={{ position: 'absolute', right: 9 * u, bottom: 8 * u }}
          label={done ? 'Cheered' : 'Cheer'}
          face={done ? cc.cheerDone : cc.cheer}
          edge={done ? cc.cheerDoneEdge : cc.cheerEdge}
          color={done ? cc.cheerDoneText : cc.cheerText}
          disabled={done}
          accessibilityLabel={done ? `Cheered ${author}` : `Cheer ${author}`}
          accessibilityHint={done ? undefined : `Celebrates ${author}'s answered prayer`}
          onPress={onCheer}
        />
      </CardShell>
    </Rise>
  )
}
