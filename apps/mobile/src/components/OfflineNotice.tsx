import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useIsOnline } from '../lib/online'
import { colors, spacing, typography } from '../theme/tokens'

/** A strip shown only while offline. `onRetry` adds a "Try again" button; `topInset` pads it below the status bar. */
export function OfflineNotice({
  message = "You're offline",
  onRetry,
  topInset,
}: {
  message?: string
  onRetry?: () => void
  topInset?: boolean
}) {
  const online = useIsOnline()
  const insets = useSafeAreaInsets()
  if (online) return null
  return (
    <View
      accessibilityRole="alert"
      style={[styles.strip, topInset && { paddingTop: insets.top + spacing.xs }]}
    >
      <Text style={styles.text}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} hitSlop={8} accessibilityRole="button">
          <Text style={styles.retry}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.Ink,
  },
  text: { fontFamily: typography.fontFamily.body, fontSize: 14, color: colors.surface },
  retry: {
    fontFamily: typography.fontFamily.display,
    fontSize: 14,
    color: colors.surface,
    textDecorationLine: 'underline',
  },
})
