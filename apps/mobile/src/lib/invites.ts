/** Step 13: the invite message, and sending it by text (expo-sms) or the system share sheet. */
import { Share } from 'react-native'
import * as SMS from 'expo-sms'
import type { OnboardingFriend } from '@biblemates/shared'

/** `installUrl`: where to get the app. Not known: only the code. (Phones do not make a biblemates:// link tappable.) */
export const inviteText = (circleName: string, code: string, installUrl?: string | null) =>
  `Join my Biblemates circle “${circleName}”. ` +
  (installUrl ? `1. Get the app: ${installUrl} 2. Enter code ${code}.` : `Enter code ${code}.`)

export type SendResult = 'sent' | 'cancelled'

/** Texts one friend. Without a texting app (a tablet, the web) it falls back to the share sheet. */
export async function sendInvite(friend: OnboardingFriend, message: string): Promise<SendResult> {
  try {
    if (friend.phone && (await SMS.isAvailableAsync())) {
      const { result } = await SMS.sendSMSAsync([friend.phone], message)
      return result === 'cancelled' ? 'cancelled' : 'sent'
    }
  } catch {
    // fall back to the share sheet
  }
  return shareInvite(message)
}

/** The system share sheet with the invite message. */
export async function shareInvite(message: string): Promise<SendResult> {
  try {
    const { action } = await Share.share({ message })
    return action === Share.dismissedAction ? 'cancelled' : 'sent'
  } catch {
    return 'cancelled'
  }
}

/** Which friends were sent their invite (by id). Sending twice changes nothing. */
export const markSent = (sent: ReadonlySet<string>, id: string): Set<string> =>
  new Set(sent).add(id)
export const allSent = (friends: readonly OnboardingFriend[], sent: ReadonlySet<string>) =>
  friends.every((f) => sent.has(f.id))

/** The big button of step 13: send everyone, share a link when nobody was picked, and "Continue" once it is done. */
export function inviteButtonLabel(
  friends: readonly OnboardingFriend[],
  sent: ReadonlySet<string>,
  shared: boolean,
): string {
  if (friends.length === 0) return shared ? 'Continue' : 'Share invite link'
  return allSent(friends, sent) ? 'Continue' : 'Send invites'
}
