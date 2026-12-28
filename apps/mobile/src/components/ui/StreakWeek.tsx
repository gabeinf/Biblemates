import { StyleSheet, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { space, useTheme } from '../../theme'
import { AppText } from './AppText'

/** Monday first. */
const INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export type DayState = 'done' | 'today' | 'future' | 'missed'
const SIZE = 36

/** Day circles: done = ember fill + white check, today = ember ring, future = line ring, missed = soft sunken dot (no alarm colour). */
export function StreakWeek({ days, labels = INITIALS }: { days: readonly DayState[]; labels?: readonly string[] }) {
  const theme = useTheme()
  const done = days.filter((d) => d === 'done').length
  return (
    <View accessible accessibilityLabel={`${done} of ${days.length} days done this week`} style={styles.row}>
      {days.map((d, i) => (
        <View key={i} style={styles.col}>
          <View
            style={[
              styles.dot,
              d === 'done' && { backgroundColor: theme.streak, borderColor: theme.streak },
              d === 'today' && { borderColor: theme.streak },
              d === 'future' && { borderColor: theme.border },
              d === 'missed' && { backgroundColor: theme.surfaceSunken, borderColor: theme.surfaceSunken },
            ]}
          >
            {d === 'done' && <Ionicons name="checkmark" size={20} color={theme.onPrimary} />}
          </View>
          <AppText variant="caption" color="textSecondary">
            {labels[i]}
          </AppText>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  col: { alignItems: 'center', gap: space.xxs },
  dot: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
})
