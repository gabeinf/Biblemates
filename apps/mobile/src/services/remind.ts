import * as Notifications from 'expo-notifications'
import { tonight } from '../lib/session-engine'

const ID = 'do-tonight'

/** It is done, or somebody else uses the phone now. */
export async function forgetReminder() {
  try {
    await Notifications.cancelScheduledNotificationAsync(ID)
  } catch {
    // none was set, or there are none here (the web)
  }
}

/**
 * One reminder on this phone, tonight, asked for with a button: that is the yes before the system's own question.
 * Null: it is too late today, notifications are off, or there are none here (the web).
 */
export async function remindTonight(body: string, now = new Date()): Promise<Date | null> {
  const date = tonight(now)
  if (!date) return null
  try {
    let { status } = await Notifications.getPermissionsAsync()
    if (status === 'undetermined') ({ status } = await Notifications.requestPermissionsAsync())
    if (status !== 'granted') return null
    await Notifications.scheduleNotificationAsync({
      identifier: ID, // a second one takes the place of the first
      content: { title: 'Your small thing for today', body, data: { url: '/quests' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    })
    return date
  } catch {
    return null
  }
}
