import { StyleSheet, View } from 'react-native'
import { Redirect, Stack, useRouter } from 'expo-router'
import { useGifts } from '../../hooks/queries'
import { farmAt, groupGiftsByDay, IN_BAG, seedWords, useRewardState } from '../../lib/rewards'
import { AppText, Card, ChunkyButton, Chibi, ScreenScaffold, SeedIcon } from '../../components/ui'
import { Waiting } from '../../components/TabError'
import { space } from '../../theme'

const dayTitle = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

/** What the farm was given lately. A packet still on its way is named; what a collected one held is in the bag there. */
export default function Seeds() {
  const router = useRouter()
  const gifts = useGifts()
  const { bag } = useRewardState()
  const header = (
    <Stack.Screen options={{ headerShown: true, title: 'Gifts', headerBackTitle: 'Back' }} />
  )
  if (gifts.data === null) return <Redirect href="/today" /> // a server without gifts
  if (!gifts.data)
    return (
      <>
        {header}
        <Waiting q={gifts} />
      </>
    )
  const days = groupGiftsByDay(gifts.data, farmAt(bag, new Date()))
  return (
    <ScreenScaffold>
      {header}
      <View style={styles.sheep}>
        <Chibi mood="idle" sheep="happy" size={96} />
      </View>
      {bag && (
        <>
          <View
            style={styles.balance}
            accessible
            accessibilityLabel={`${seedWords(bag.mixed)}. ${IN_BAG}`}
          >
            <SeedIcon size={56} />
            <AppText variant="display">{bag.mixed}</AppText>
          </View>
          <AppText variant="callout" color="textSecondary" style={styles.center}>
            {IN_BAG}
          </AppText>
        </>
      )}
      <ChunkyButton label="Go to the pasture" onPress={() => router.dismissTo('/pasture')} />
      {days.length === 0 ? (
        <Card>
          <AppText variant="body" color="textSecondary">
            No gifts yet. Finish a goal or a quest and it is on its way to the farm.
          </AppText>
        </Card>
      ) : (
        days.map((d) => (
          <Card key={d.day}>
            <AppText variant="callout" color="textSecondary" accessibilityRole="header">
              {dayTitle(d.day)}
            </AppText>
            {d.gifts.map((g) => (
              <View key={g.id} accessible accessibilityLabel={`${g.from}, ${g.words}`}>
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

const styles = StyleSheet.create({
  sheep: { alignItems: 'center' },
  center: { textAlign: 'center' },
  balance: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
})
