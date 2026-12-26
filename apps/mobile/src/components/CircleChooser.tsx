import { useState } from 'react'
import { StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native'
import { useCreateCircle, useJoinCircle } from '../hooks/queries'
import { errorText } from '../lib/time-limit'
import { Button, Card } from './ui'
import { colors, radii, spacing, typography } from '../theme/tokens'

export type CircleMode = 'choose' | 'create' | 'join'

/** Start a circle or join one by invite code. Used by circle-setup and by account settings. */
export function CircleChooser({
  mode,
  onModeChange,
  style,
}: {
  mode: CircleMode
  onModeChange: (mode: CircleMode) => void
  style?: StyleProp<ViewStyle>
}) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const create = useCreateCircle()
  const join = useJoinCircle()
  const failed = create.error ?? join.error

  return (
    <View style={[styles.root, style]}>
      {mode === 'choose' && (
        <>
          <Button label="Start a new circle" onPress={() => onModeChange('create')} />
          <Button label="I have an invite code" variant="outline" onPress={() => onModeChange('join')} />
        </>
      )}

      {mode === 'create' && (
        <Card>
          <Text style={styles.label}>Circle name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Smith Family, Tuesday Group"
            placeholderTextColor={colors.inactive}
            value={name}
            onChangeText={setName}
            maxLength={60}
            autoFocus
          />
          <Button label="Create circle" loading={create.isPending} disabled={!name.trim()} onPress={() => create.mutate(name)} />
          <Button label="Back" variant="ghost" onPress={() => onModeChange('choose')} />
        </Card>
      )}

      {mode === 'join' && (
        <Card>
          <Text style={styles.label}>Invite code</Text>
          <TextInput
            style={[styles.input, styles.code]}
            placeholder="ABC123"
            placeholderTextColor={colors.inactive}
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            autoFocus
          />
          <Button label="Join circle" loading={join.isPending} disabled={code.trim().length < 6} onPress={() => join.mutate(code)} />
          <Button label="Back" variant="ghost" onPress={() => onModeChange('choose')} />
        </Card>
      )}

      {failed ? <Text style={styles.error}>{errorText(failed)}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  label: { fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.caption, color: colors.muted },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.sm,
    fontFamily: typography.fontFamily.body,
    fontSize: typography.fontSize.bodySmall,
    color: colors.Ink,
  },
  code: { letterSpacing: 6, fontSize: typography.fontSize.subTitle, textAlign: 'center' },
  error: { color: colors.danger, fontFamily: typography.fontFamily.body },
})
