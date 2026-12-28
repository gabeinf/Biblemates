/** Said before the first message of Scripture chat: who answers, and where the words go. Nothing is sent before "OK, let's talk". */
import type { ReactNode } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { privacyUrl } from '../../lib/purchases'
import { AppText, Button, Card } from '../ui'
import { spacing } from '../../theme/tokens'

export const AI_TITLE = 'Before you ask'
export const AI_SENT =
  'What you write in this chat is sent to Anthropic and OpenAI to find verses and answer you.'
const AI_TEXT = `Answers here are written by AI. ${AI_SENT} We don't add your name or email. AI can be wrong, so check the verses yourself.`

export function AiCard({
  sheep,
  onAllow,
  onLeave,
}: {
  sheep: ReactNode
  onAllow: () => void
  onLeave: () => void
}) {
  const insets = useSafeAreaInsets()
  const privacy = privacyUrl()
  return (
    <View style={[styles.screen, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      {/* the words scroll when they do not fit, the buttons are always there */}
      <ScrollView contentContainerStyle={styles.words}>
        {sheep}
        <Card>
          <AppText variant="headline" accessibilityRole="header">
            {AI_TITLE}
          </AppText>
          <AppText variant="callout">{AI_TEXT}</AppText>
          {privacy ? (
            <Pressable
              onPress={() => void Linking.openURL(privacy).catch(() => {})}
              accessibilityRole="link"
              style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
            >
              <AppText
                variant="callout"
                color="primary"
                style={{ textDecorationLine: 'underline' }}
              >
                Privacy policy
              </AppText>
            </Pressable>
          ) : null}
        </Card>
      </ScrollView>
      <View style={styles.buttons}>
        <Button label="OK, let's talk" onPress={onAllow} />
        <Button label="Not now" variant="ghost" onPress={onLeave} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  words: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg, gap: spacing.xs },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  buttons: { paddingHorizontal: spacing.lg, gap: spacing.xxs },
})
