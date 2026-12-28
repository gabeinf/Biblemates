import { useEffect } from 'react'
import { Text, View } from 'react-native'
import * as SplashScreen from 'expo-splash-screen'
import { colors, spacing, typography } from '../theme/tokens'

/** A build made without its server address cannot start. It says so, in the phone's own font, instead of closing or staying on the splash. */
export function MissingSettings({ names }: { names: string[] }) {
  useEffect(() => void SplashScreen.hideAsync(), [])
  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        padding: spacing.lg,
        gap: spacing.md,
        backgroundColor: colors.paper,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: typography.fontSize.subTitle, color: colors.Ink }}
      >
        This build is missing its settings.
      </Text>
      <Text style={{ fontSize: typography.fontSize.bodySmall, color: colors.Ink }}>
        {`It was made without ${names.join(' and ')}. Set them for the build and make it again: docs/testflight.md.`}
      </Text>
    </View>
  )
}
