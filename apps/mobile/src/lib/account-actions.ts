/** What a player can do with their account, in Settings and on the page before the app. */
import { Alert } from 'react-native'
import { forgetJournal } from './journal-store'
import { refreshPro } from './pro'
import { restore } from './purchases'
import { supabase } from './supabase'
import { unregisterPush } from '../services/notifications'
import { deleteAccount } from '../services/profile'
import { forgetReminder } from '../services/remind'

export async function restorePurchases() {
  try {
    const found = await restore()
    void refreshPro()
    Alert.alert(
      found ? 'Purchases restored' : 'Nothing to restore',
      found ? undefined : 'No earlier purchase was found.',
    )
  } catch (e) {
    Alert.alert('Could not restore', e instanceof Error ? e.message : 'Try again.')
  }
}

export async function signOut() {
  try {
    await unregisterPush()
    await forgetReminder()
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  } catch (e) {
    Alert.alert('Error signing out', e instanceof Error ? e.message : 'Try again.')
  }
}

// Two steps: explain, then a final "Delete forever". Signing out last sends the signed-out guard to onboarding.
export const confirmDelete = () =>
  Alert.alert(
    'Delete account?',
    'This removes your profile, reflections and progress. It cannot be undone.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Continue',
        style: 'destructive',
        onPress: () =>
          Alert.alert(
            'Delete forever?',
            'Your account and everything in it will be gone for good.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete forever',
                style: 'destructive',
                onPress: async () => {
                  try {
                    await unregisterPush() // needs the still-valid session, so before the delete
                    await deleteAccount()
                    forgetJournal()
                    await forgetReminder()
                    await supabase.auth.signOut({ scope: 'local' }) // the server-side user is already gone
                  } catch (e) {
                    Alert.alert(
                      'Could not delete account',
                      e instanceof Error ? e.message : 'Try again.',
                    )
                  }
                },
              },
            ],
          ),
      },
    ],
  )
