import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CircleChooser, type CircleMode } from '../CircleChooser'
import { useStudyStats } from '../../hooks/use-study-stats'
import { useWelcome } from '../../lib/welcome-store'
import { StatChip } from '../study/parts'
import { LambView, Muted } from '../ui'
import { MenuButton } from './parts'
import { colors, spacing, typography } from '../../theme/tokens'

/**
 * The Circle tab for a player without a circle: start one or join one with an invite code. `/circle?start=create` and `?start=join`,
 * used once, open that form. Their streak, theirs alone, opens from here.
 */
export function NoCircle() {
  const [mode, setMode] = useState<CircleMode>('choose')
  const lost = useWelcome()?.lost
  const { start } = useLocalSearchParams<{ start?: string }>()
  const navigation = useNavigation()
  const router = useRouter()
  const { streak } = useStudyStats()
  /** The router queues what is asked for, so a double tap would open the streak twice. */
  const went = useRef(0)
  const openStreak = () => {
    if (Date.now() - went.current < 1000) return
    went.current = Date.now()
    router.navigate('/streak')
  }
  const asked = start === 'create' || start === 'join' ? start : null
  const [took, setTook] = useState<CircleMode | null>(null)
  if (asked !== took) {
    setTook(asked)
    if (asked) setMode(asked)
  }
  useEffect(() => {
    if (asked) navigation.setParams({ start: undefined } as never)
  }, [asked, navigation])
  return (
    <SafeAreaView style={styles.screen} testID="no-circle">
      <View style={styles.top}>
        <MenuButton color={colors.Ink} />
        <Pressable
          onPress={openStreak}
          disabled={streak === undefined} // unseen until it is known
          accessible={streak !== undefined}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={streak == null ? 'Streak' : `${streak} day streak`}
          accessibilityHint="Opens the streak"
        >
          <StatChip icon="flame" value={streak} label="Streak" />
        </Pressable>
      </View>
      {mode === 'choose' && <LambView view="front" look="default" size={120} style={{ alignSelf: 'center' }} />}
      <Text style={styles.title}>Walk with a circle</Text>
      <Muted>
        {lost ??
          'Biblemates is better with a few people you love reading the same passage. Start a circle, or join one with an invite code.'}
      </Muted>
      <CircleChooser mode={mode} onModeChange={setMode} style={{ marginTop: spacing.lg }} />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: typography.fontFamily.display, fontSize: typography.fontSize.title, color: colors.Ink },
})
