import { StyleSheet, View } from 'react-native'
import { Stack } from 'expo-router'
import {
  useBankedFreezes,
  useBuyStreakFreeze,
  useSeedBalance,
  useSeedHistory,
} from '../../hooks/queries'
import {
  FREEZE_COST,
  MAX_BANKED_FREEZES,
  SEED_REASON_LABEL,
  SEEDS_PER_DAY,
  SEEDS_PER_REFLECTION,
  freezeBlockedReason,
  groupSeedsByDay,
} from '../../lib/seeds'
import {
  AppText,
  Card,
  ChunkyButton,
  Chibi,
  ErrorState,
  Loading,
  ScreenScaffold,
  SeedIcon,
} from '../../components/ui'
import { blank } from '../../components/quests/parts'
import { space } from '../../theme'

const dayTitle = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
const signed = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`

export default function Seeds() {
  const balance = useSeedBalance()
  const history = useSeedHistory()
  const banked = useBankedFreezes()
  const buy = useBuyStreakFreeze()

  if (history.isError)
    return <ErrorState message={history.error.message} onRetry={() => history.refetch()} />
  if (history.isPending) return <Loading />

  const days = groupSeedsByDay(history.data)
  const bankedCount = banked.data ?? 0
  // An unknown bank count or balance (still loading or failed) blocks the buy; the server re-checks anyway.
  const blocked =
    banked.data === undefined || balance.data === undefined
      ? 'Checking your freezes…'
      : freezeBlockedReason(balance.data, bankedCount)

  return (
    <ScreenScaffold>
      <Stack.Screen options={{ headerShown: true, title: 'Seeds', headerBackTitle: 'Today' }} />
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
        <AppText variant="headline">Streak freeze</AppText>
        <AppText variant="body">
          Covers one missed day so your streak survives. {FREEZE_COST} seeds each, up to{' '}
          {MAX_BANKED_FREEZES} banked.
        </AppText>
        <AppText variant="callout" color="textSecondary">
          Banked: {banked.data ?? blank(1)} of {MAX_BANKED_FREEZES}
        </AppText>
        <ChunkyButton
          variant="reward"
          label={`Buy for ${FREEZE_COST} seeds`}
          disabled={!!blocked}
          loading={buy.isPending}
          onPress={() => buy.mutate()}
        />
        {(blocked ?? buy.error) && (
          <AppText variant="callout" color="textSecondary" accessibilityLiveRegion="polite">
            {blocked ?? 'Couldn’t buy a freeze. Try again.'}
          </AppText>
        )}
      </Card>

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
  balance: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.sm,
  },
})
