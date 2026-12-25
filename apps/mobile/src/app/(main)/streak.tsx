import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Stack } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useSharedStreak, useStreak, useStreakHistory } from '../../hooks/queries'
import { useOpenRepair } from '../../hooks/use-open-repair'
import { askLine, NEW_WALK, type SharedStreak } from '../../lib/shared-streak'
import { bestStreak, monthGrid, nextMilestone, ownDays } from '../../lib/streak'
import { Crook } from '../../components/streak/Crook'
import { STREAK_MILESTONES } from '../../lib/celebrations'
import { todayIso } from '../../lib/study-day'
import {
  AppText,
  Card,
  Chibi,
  ChunkyButton,
  ScreenScaffold,
  StatTile,
} from '../../components/ui'
import { Waiting } from '../../components/TabError'
import { control, icon, radius, space, useTheme } from '../../theme'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const SIZE = 36

export default function Streak() {
  const theme = useTheme()
  const shared = useSharedStreak()
  const s = shared.data
  // only a server without the shared streak still shows the personal one
  const history = useStreakHistory()
  const completedAt = history.data?.completedAt ?? []
  const frozen = history.data?.frozen ?? []
  const streak = useStreak(completedAt) ?? 0
  const today = todayIso()
  const [offset, setOffset] = useState(0) // months back from this one
  const shown = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - offset, 1)
  const title = shown.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const q = s === null ? history : shared
  const header = (
    <Stack.Screen options={{ headerShown: true, title: 'Streak', headerBackTitle: 'Today' }} />
  )
  if (q.data === undefined)
    return (
      <>
        {header}
        <Waiting q={q} />
      </>
    )

  const weeks = monthGrid(shown.getFullYear(), shown.getMonth(), s ? s.days : ownDays(completedAt, frozen), today)
  const next = nextMilestone(streak)

  return (
    <ScreenScaffold>
      {header}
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
          value={s ? s.best : Math.max(streak, bestStreak(completedAt, frozen))}
          index={1}
        />
      </View>

      {s?.repair && <RepairIt s={s} />}
      {s && !s.repair && s.n === 0 && (
        <Card>
          <AppText variant="body">{NEW_WALK}</AppText>
        </Card>
      )}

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
                    accessibilityLabel={`${new Date(c.iso + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}${c.state ? `, ${c.state}` : ''}`}
                    style={[
                      styles.dot,
                      c.state === 'complete' && {
                        backgroundColor: theme.streak,
                        borderColor: theme.streak,
                      },
                      c.state === 'repaired' && { backgroundColor: theme.streakTint },
                      c.state === 'missed' && { borderColor: theme.border, borderStyle: 'dashed' },
                      c.iso === today && !c.state && { borderColor: theme.streak },
                    ]}
                  >
                    {c.state === 'repaired' ? (
                      <Crook size={28} />
                    ) : (
                      <AppText
                        variant="caption"
                        color={
                          c.state === 'complete' ? 'onPrimary' : c.future ? 'textTertiary' : 'text'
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
        {!!s?.repairs && (
          <AppText variant="body">
            {`Gifted repairs: ${s.repairs}. Each mends one missed day.`}
          </AppText>
        )}
        <AppText variant="callout" color="textSecondary">
          Next milestone: {next} days ({next - streak} to go)
        </AppText>
      </Card>
    </ScreenScaffold>
  )
}

/** The same repair as the full screen, for as long as the day can be mended. */
function RepairIt({ s }: { s: SharedStreak }) {
  const open = useOpenRepair(s)
  return (
    <Card>
      <AppText variant="body">{askLine(s)}</AppText>
      <ChunkyButton label="Repair" variant="reward" onPress={open} />
    </Card>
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
