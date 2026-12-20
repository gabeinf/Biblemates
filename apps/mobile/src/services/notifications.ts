import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { getItemAsync, setItemAsync } from 'expo-secure-store';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import type { NotificationPrefs } from '../types/db';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'America/New_York';

/** The streak day, reminders and quiet hours follow this zone, so save it on every signed-in launch (no permission needed). */
export async function syncTimezone(userId: string) {
  const { error } = await supabase.from('notification_prefs').upsert({ user_id: userId, timezone: deviceTimezone() });
  if (error) throw new Error(error.message);
}

/** OS notification permission, for the prefs card. */
export async function getPushPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  return (await Notifications.getPermissionsAsync()).status
}

const PRIMED_KEY = 'push-priming-answered';

/** True until the user answers our explainer sheet, and only while the OS would still show its prompt. */
export async function shouldPrimePush(): Promise<boolean> {
  if ((await getItemAsync(PRIMED_KEY)) !== null) return false;
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  return status === 'undetermined' && canAskAgain;
}

/** Remember the answer (so the sheet never returns); the OS prompt only follows a Yes. */
export async function answerPushPriming(userId: string, yes: boolean) {
  await setItemAsync(PRIMED_KEY, yes ? 'yes' : 'no');
  if (yes) await registerForPush(userId, true);
}

/**
 * Fetches the Expo push token and stores it for the signed-in user. Safe to call on every
 * launch: it only asks the OS for permission when `ask` is set (after our explainer sheet).
 * No-ops on simulators.
 */
export async function registerForPush(userId: string, ask = false): Promise<string | null> {
  if (!Device.isDevice) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && ask) {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== 'granted') return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

  await supabase.from('push_tokens').upsert({
    token,
    user_id: userId,
    platform: Platform.OS,
    updated_at: new Date().toISOString(),
  });
  // Keep server-side timezone in sync so reminders and quiet hours are local.
  await supabase.from('notification_prefs').upsert({ user_id: userId, timezone: deviceTimezone() });
  return token;
}

export async function unregisterPush() {
  try {
    if (!Device.isDevice) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await supabase.from('push_tokens').delete().eq('token', token);
  } catch {
    // ignore — signing out shouldn't fail because of push cleanup
  }
}

export async function getPrefs(userId: string): Promise<NotificationPrefs> {
  const { data, error } = await supabase.from('notification_prefs').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return data;
  const { data: created, error: insertError } = await supabase
    .from('notification_prefs')
    .upsert({ user_id: userId, timezone: deviceTimezone() })
    .select()
    .single();
  if (insertError) throw new Error(insertError.message);
  return created;
}

export async function updatePrefs(userId: string, patch: Partial<NotificationPrefs>) {
  const { error } = await supabase.from('notification_prefs').update(patch).eq('user_id', userId);
  if (error) throw new Error(error.message);
}
