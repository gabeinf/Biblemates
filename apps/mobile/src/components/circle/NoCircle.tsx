import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CircleChooser, type CircleMode } from '../CircleChooser'
import { CIRCLE_FULL } from '../../lib/invite-code'
import { useWelcome } from '../../lib/welcome-store'
import { LambView, Muted } from '../ui'
import { colors, spacing, typography } from '../../theme/tokens'

/** The Circle tab for a player who signed up alone: start a circle or join one with an invite code. */
export function NoCircle() {
  const [mode, setMode] = useState<CircleMode>('choose')
  const full = useWelcome()?.full
  return (
    <SafeAreaView style={styles.screen} testID="no-circle">
      {mode === 'choose' && <LambView view="front" look="default" size={120} style={{ alignSelf: 'center' }} />}
      <Text style={styles.title}>Walk with a circle</Text>
      <Muted>
        {full
          ? CIRCLE_FULL
          : 'Biblemates is better with a few people you love reading the same passage. Start a circle, or join one with an invite code.'}
      </Muted>
      <CircleChooser mode={mode} onModeChange={setMode} style={{ marginTop: spacing.lg }} />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: spacing.md },
  title: { fontFamily: typography.fontFamily.display, fontSize: typography.fontSize.title, color: colors.Ink },
})
