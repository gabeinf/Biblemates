import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { Platform } from 'react-native'
import * as Notifications from 'expo-notifications'
import { notificationRoute } from '../lib/notification-route'

/** Opens the screen a push notification points at (data.url), on cold start and when the app is already running. */
export function useNotificationRouting() {
  const router = useRouter()
  useEffect(() => {
    const open = (n: Notifications.Notification) =>
      router.push(notificationRoute(n.request.content.data?.url))
    // Not implemented in expo-notifications' web module: it throws and blanks the whole signed-in app.
    const last = Platform.OS === 'web' ? null : Notifications.getLastNotificationResponse()
    if (last) open(last.notification)
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification))
    return () => sub.remove()
  }, [router])
}
