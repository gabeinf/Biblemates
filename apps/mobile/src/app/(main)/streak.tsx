import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Stack } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useStreak, useStreakHistory } from '../../hooks/queries'
import { bestStreak, freezeAvailable, monthGrid, nextMilestone } from '../../lib/streak'
import { STREAK_MILESTONES } from '../../lib/celebrations'
import { todayIso } from '../../lib/study-day'
import {
  AppText,
  Card,
  Chibi,
  ErrorState,
  Loading,
  ScreenScaffold,
  StatTile,
} from '../../components/ui'
import { control, icon, radius, space, useTheme } from '../../theme'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const SIZE = 36

export default function Streak() {
  const theme = useTheme()
  const history = useStreakHistory()
  const completedAt = history.data?.completedAt ?? []
  const frozen = history.data?.frozen ?? []
  const streak = useStreak(completedAt)
  const today = todayIso()
  const [offset, setOffset] = useState(0) // months back from this one
  const shown = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - offset, 1)
  const title = shown.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  if (history.isError)
    return <ErrorState message={history.error.message} onRetry={() => history.refetch()} />
  if (history.isPending) return <Loading />

  const weeks = monthGrid(shown.getFullYear(), shown.getMonth(), completedAt, frozen, today)
  const next = nextMilestone(streak)
  const freeze = freezeAvailable(frozen, today)

  return (
    <ScreenScaffold>
      <Stack.Screen options={{ headerShown: true, title: 'Streak', headerBackTitle: 'Today' }} />
      <View style={styles.sheep}>
        <Chibi
          mood="idle"
          sheep={STREAK_MILESTONES.includes(streak) ? 'celebrate' : streak > 0 ? 'proud' : 'idle'}
          size={96}
        />
      </View>
      <View style={styles.row}>
        <StatTile
          kind="streak"
          label="Current"
          value={streak}
          icon={<Ionicons name="flame" size={icon.lg} color={theme.streak} />}
        />
        <StatTile
          kind="streak"
          label="Best"
          value={Math.max(streak, bestStreak(completedAt, frozen))}
          index={1}
        />
      </View>

      <Card>
        <View style={styles.month}>
          <Pressable
            hitSlop={control.hitSlop}
            onPress={() => setOffset(offset + 1)}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            style={styles.nav}
          >
            <Ionicons name="chevron-back" size={icon.lg} color={theme.text} />
          </Pressable>
          <AppText variant="headline" accessibilityRole="header">
            {title}
          </AppText>
          <Pressable
            hitSlop={control.hitSlop}
            disabled={offset === 0}
            onPress={() => setOffset(offset - 1)}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            accessibilityState={{ disabled: offset === 0 }}
            style={[styles.nav, offset === 0 && { opacity: 0.3 }]}
          >
            <Ionicons name="chevron-forward" size={icon.lg} color={theme.text} />
          </Pressable>
        </View>
        <View
          style={styles.week}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {WEEKDAYS.map((d, i) => (
            <AppText key={i} variant="caption" color="textSecondary" style={styles.cell}>
              {d}
            </AppText>
          ))}
        </View>
        {weeks.map((w, i) => (
          <View key={i} style={styles.week}>
            {w.map((c, j) =>
              c ? (
                <View key={j} style={styles.cell}>
                  <View
                    accessible
                    accessibilityLabel={`${new Date(c.iso + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}${c.state === 'done' ? ', read' : c.state === 'frozen' ? ', frozen' : ''}`}
                    style={[
                      styles.dot,
                      c.state === 'done' && {
                        backgroundColor: theme.streak,
                        borderColor: theme.streak,
                      },
                      c.state === 'frozen' && {
                        backgroundColor: theme.primaryTint,
                        borderColor: theme.primary,
                      },
                      c.iso === today && c.state === 'none' && { borderColor: theme.streak },
                    ]}
                  >
                    {c.state === 'frozen' ? (
                      <Ionicons name="snow" size={icon.md} color={theme.primary} />
                    ) : (
                      <AppText
                        variant="caption"
                        color={
                          c.state === 'done' ? 'onPrimary' : c.future ? 'textTertiary' : 'text'
                        }
                      >
                        {c.day}
                      </AppText>
                    )}
                  </View>
                </View>
              ) : (
                <View key={j} style={styles.cell} />
              ),
            )}
          </View>
        ))}
      </Card>

      <Card>
        <AppText variant="body">
          {freeze
            ? 'Streak freeze ready: it covers one missed day.'
            : 'Streak freeze used this week. You get another after seven days.'}
        </AppText>
        <AppText variant="callout" color="textSecondary">
          Next milestone: {next} days ({next - streak} to go)
        </AppText>
      </Card>
    </ScreenScaffold>
  )
}

const styles = StyleSheet.create({
  sheep: { alignItems: 'center' },
  row: { flexDirection: 'row', gap: space.sm },
  month: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.sm,
  },
  nav: {
    width: control.minTouch,
    height: control.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  week: { flexDirection: 'row', marginBottom: space.xxs },
  cell: { flex: 1, alignItems: 'center' },
  dot: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
