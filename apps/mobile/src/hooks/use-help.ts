import { Alert, Linking } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import Constants from 'expo-constants'
import * as Device from 'expo-device'
import { useAppConfig } from './queries'
import { useAuthContext } from './use-auth-context'

/** What we need to look into a problem, and nothing else about the player. */
const facts = (userId: string | null) =>
  [
    `App ${Constants.expoConfig?.version ?? '?'} (${Constants.platform?.ios?.buildNumber ?? '?'})`,
    `Phone: ${Device.modelName ?? '?'}`,
    `${Device.osName ?? 'iOS'} ${Device.osVersion ?? '?'}`,
    `User: ${userId ?? '?'}`,
  ].join('\n')

/** "Get help": an email to us with the facts filled in; without a mail app the address is copied. Null while there is no address. */
export function useHelp(): (() => Promise<void>) | null {
  const address = useAppConfig()?.help_email
  const { userId } = useAuthContext()
  if (!address) return null
  return async () => {
    const body = encodeURIComponent(`\n\n\n${facts(userId)}`)
    try {
      await Linking.openURL(`mailto:${address}?subject=Biblemates&body=${body}`)
    } catch {
      const copied = await Clipboard.setStringAsync(address).catch(() => false)
      Alert.alert(
        'No mail app found',
        copied ? `We copied our address: ${address}` : `Write to us at ${address}`,
      )
    }
  }
}
