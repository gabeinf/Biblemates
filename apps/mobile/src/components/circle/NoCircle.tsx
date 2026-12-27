import { useEffect, useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { useLocalSearchParams, useNavigation } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CircleChooser, type CircleMode } from '../CircleChooser'
import { useWelcome } from '../../lib/welcome-store'
import { LambView, Muted } from '../ui'
import { MenuButton } from './parts'
import { colors, spacing, typography } from '../../theme/tokens'

/**
 * The Circle tab for a player without a circle: start one or join one with an invite code. `/circle?start=create` and `?start=join`,
 * used once, open that form.
 */
export function NoCircle() {
  const [mode, setMode] = useState<CircleMode>('choose')
  const lost = useWelcome()?.lost
  const { start } = useLocalSearchParams<{ start?: string }>()
  const navigation = useNavigation()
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
      <MenuButton color={colors.Ink} />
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
  title: { fontFamily: typography.fontFamily.display, fontSize: typography.fontSize.title, color: colors.Ink },
})
