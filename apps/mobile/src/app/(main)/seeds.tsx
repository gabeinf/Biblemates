import { StyleSheet, View } from 'react-native'
import { Stack, useRouter } from 'expo-router'
import {
  useGifts,
  useSeedBalance,
  useSeedHistory,
} from '../../hooks/queries'
import { farmAt, groupGiftsByDay, IN_BAG, seedWords, useRewardState } from '../../lib/rewards'
import {
  SEED_REASON_LABEL,
  SEEDS_PER_DAY,
  SEEDS_PER_REFLECTION,
  groupSeedsByDay,
} from '../../lib/seeds'
import {
  AppText,
  Card,
  ChunkyButton,
  Chibi,
  ScreenScaffold,
  SeedIcon,
} from '../../components/ui'
import { Waiting } from '../../components/TabError'
import { blank } from '../../components/quests/parts'
import { space } from '../../theme'

const dayTitle = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
const signed = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`

/** Where rewards go: the gifts for the pasture, or the old balance while the server still keeps one. */
export default function Seeds() {
  return useRewardState().on ? <GiftList /> : <Balance />
}

/** What the farm was given lately. A packet still on its way is named; what a collected one held is in the bag there. */
function GiftList() {
  const router = useRouter()
  const gifts = useGifts()
  const { bag } = useRewardState()
  const header = (
    <Stack.Screen options={{ headerShown: true, title: 'Gifts', headerBackTitle: 'Back' }} />
  )
  if (!gifts.data)
    return (
      <>
        {header}
        <Waiting q={gifts} />
      </>
    )
  const days = groupGiftsByDay(gifts.data, farmAt(bag, new Date()))
  const mixed = bag?.mixed ?? 0
  return (
    <ScreenScaffold>
      {header}
      <View style={styles.sheep}>
        <Chibi mood="idle" sheep="happy" size={96} />
      </View>
      <View
        style={styles.balance}
        accessible
        accessibilityLabel={`${seedWords(true, mixed)}. ${IN_BAG}`}
      >
        <SeedIcon size={56} />
        <AppText variant="display">{mixed}</AppText>
      </View>
      <AppText variant="callout" color="textSecondary" style={styles.center}>
        {IN_BAG}
      </AppText>
      <ChunkyButton label="Go to the pasture" onPress={() => router.dismissTo('/pasture')} />
      {days.length === 0 ? (
        <Card>
          <AppText variant="body" color="textSecondary">
            No gifts yet. Finish a goal, a quest or a chapter and it is on its way to the farm.
          </AppText>
        </Card>
      ) : (
        days.map((d) => (
          <Card key={d.day}>
            <AppText variant="callout" color="textSecondary" accessibilityRole="header">
              {dayTitle(d.day)}
            </AppText>
            {d.gifts.map((g) => (
              <View
                key={g.id}
                accessible
                accessibilityLabel={`${g.from}, ${g.words}`}
              >
                <AppText variant="body">{g.from}</AppText>
                <AppText variant="callout" color="rewardInk">
                  {g.words}
                </AppText>
              </View>
            ))}
          </Card>
        ))
      )}
    </ScreenScaffold>
  )
}

function Balance() {
  const balance = useSeedBalance()
  const history = useSeedHistory()

  const header = (
    <Stack.Screen options={{ headerShown: true, title: 'Seeds', headerBackTitle: 'Today' }} />
  )
  if (!history.data)
    return (
      <>
        {header}
        <Waiting q={history} />
      </>
    )

  const days = groupSeedsByDay(history.data)

  return (
    <ScreenScaffold>
      {header}
      <View style={styles.sheep}>
        <Chibi mood="idle" sheep="happy" size={96} />
      </View>
      <View
        style={styles.balance}
        accessible
        accessibilityLabel={balance.data === undefined ? 'Seeds' : `${balance.data} seeds`}
      >
        <SeedIcon size={56} />
        <AppText variant="display">{balance.data ?? blank(2)}</AppText>
      </View>

      <Card>
        <AppText variant="headline">How to earn</AppText>
        <AppText variant="body">{SEEDS_PER_DAY} seeds each day you finish your reading.</AppText>
        <AppText variant="body">
          {SEEDS_PER_REFLECTION} seeds for each reflection you share with your circle.
        </AppText>
      </Card>

      <AppText variant="headline" accessibilityRole="header">
        History
      </AppText>
      {days.length === 0 ? (
        <Card>
          <AppText variant="body" color="textSecondary">
            No seeds yet. Finish today&apos;s reading to plant your first {SEEDS_PER_DAY}.
          </AppText>
        </Card>
      ) : (
        days.map((d) => (
          <Card key={d.day}>
            <View style={styles.row}>
              <AppText variant="callout" color="textSecondary" accessibilityRole="header">
                {dayTitle(d.day)}
              </AppText>
              <AppText variant="callout" color="textSecondary">
                {signed(d.total)}
              </AppText>
            </View>
            {d.entries.map((e) => (
              <View
                key={`${e.reason}:${e.ref}`}
                style={styles.row}
                accessible
                accessibilityLabel={`${SEED_REASON_LABEL[e.reason]}, ${signed(e.amount)} seeds`}
              >
                <AppText variant="body">{SEED_REASON_LABEL[e.reason]}</AppText>
                <AppText variant="body" color={e.amount > 0 ? 'rewardInk' : 'textSecondary'}>
                  {signed(e.amount)}
                </AppText>
              </View>
            ))}
          </Card>
        ))
      )}
    </ScreenScaffold>
  )
}

const styles = StyleSheet.create({
  sheep: { alignItems: 'center' },
  center: { textAlign: 'center' },
  balance: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.sm,
  },
})
