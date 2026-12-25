import { useState } from 'react'
import { KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuthContext } from '../../hooks/use-auth-context'
import { Button, Eyebrow, LambView, Muted } from '../../components/ui'
import { CircleChooser, type CircleMode } from '../../components/CircleChooser'
import { colors, spacing, typography } from '../../theme/tokens'
import { firstName } from '../../lib/format'

export default function CircleSetup() {
  const { profile } = useAuthContext()
  const router = useRouter()
  const [mode, setMode] = useState<CircleMode>('choose')

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.body}
      >
        {mode === 'choose' && <LambView view="front" look="default" size={120} style={{ alignSelf: 'center' }} />}
        <Eyebrow>Welcome, {firstName(profile?.display_name)}</Eyebrow>
        <Text style={styles.title}>{'Grow together,\nevery day.'}</Text>
        <Muted>
          Biblemates works best with a small circle — a partner, your family, or a few friends
          reading the same passage each day.
        </Muted>

        <CircleChooser mode={mode} onModeChange={setMode} style={{ marginTop: spacing.lg }} />

        {mode === 'choose' && (
          <Button
            label="Account & settings"
            variant="ghost"
            onPress={() => router.navigate('/profile')}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: spacing.md },
  title: {
    fontFamily: typography.fontFamily.display,
    fontSize: 44,
    lineHeight: 48,
    color: colors.Ink,
  },
})
