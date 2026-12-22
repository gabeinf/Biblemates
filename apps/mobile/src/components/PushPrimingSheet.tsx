import { Modal, Pressable, StyleSheet, View } from 'react-native'
import { space, useTheme } from '../theme'
import { AppText, ChunkyButton, LambView, Sheet } from './ui'

/** Our own ask before the OS push prompt: Yes triggers the prompt, Not now is remembered. */
export function PushPrimingSheet({
  visible,
  onAnswer,
}: {
  visible: boolean
  onAnswer: (yes: boolean) => void
}) {
  const theme = useTheme()
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => onAnswer(false)}
    >
      <Pressable style={styles.scrim} onPress={() => onAnswer(false)} accessibilityLabel="Close" />
      <Sheet style={{ backgroundColor: theme.surface }}>
        <View style={styles.center}>
          <LambView view="front" look="default" size={120} />
          <AppText variant="headline" style={styles.text}>
            Want a gentle nudge?
          </AppText>
          <AppText variant="body" color="textSecondary" style={styles.text}>
            {"We'll remind you to read, and tell you when a friend prays for you."}
          </AppText>
        </View>
        <ChunkyButton label="Yes, remind me" onPress={() => onAnswer(true)} />
        <ChunkyButton label="Not now" variant="secondary" onPress={() => onAnswer(false)} />
      </Sheet>
    </Modal>
  )
}

const styles = StyleSheet.create({
  scrim: { flex: 1 },
  center: { alignItems: 'center', gap: space.xs },
  text: { textAlign: 'center' },
})
