import { Stack, useRouter } from 'expo-router'
import { markAppReady } from '../../lib/splash'
import { showCelebration } from '../../lib/celebrations'
import { useCallback, useEffect, useState } from 'react'
import { useEntitlementGate } from '../../hooks/use-entitlement'
import { setOnboardingTail } from '../../lib/onboarding-tail'
import { View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthContext } from '../../hooks/use-auth-context'
import { useNotificationRouting } from '../../hooks/use-notification-routing'
import { prefetchLaunchData, useCircleRealtime, useMyCircle } from '../../hooks/queries'
import { registerForPush, syncTimezone } from '../../services/notifications'
import { PushPrimingSheet } from '../../components/PushPrimingSheet'
import { usePushPriming } from '../../hooks/use-push-priming'
import { useAutoLightFire } from '../../hooks/use-circle-fire'
import { ErrorState } from '../../components/ui'
import { OfflineNotice } from '../../components/OfflineNotice'
import { useOnlineProbe } from '../../lib/online'
import { useQuestSync } from '../../hooks/use-quests'
import { useLookSync } from '../../hooks/use-my-look'
import { useTodaySync } from '../../hooks/use-today-sync'
import { useReadingSync } from '../../hooks/use-reading-sync'
import { useSessionSync } from '../../hooks/use-session-sync'
import { colors, typography } from '../../theme/tokens'

export default function MainLayout() {
  const { userId } = useAuthContext()
  const circle = useMyCircle()
  const hasCircle = !!circle.data

  const router = useRouter()
  // The app opens only once a trial has started or a purchase went through (fail-open cases excepted, see lib/purchases).
  const gate = useEntitlementGate(userId)
  useEffect(() => {
    if (gate !== 'trial') return
    setOnboardingTail(true) // keeps the onboarding screens reachable while signed in
    router.replace('/onboarding/14')
  }, [gate, router])
  // Everyone finished the study: celebrate once, wherever they are in the app.
  const onMilestone = useCallback(() => showCelebration(router, 'study'), [router])
  useCircleRealtime(circle.data?.id, onMilestone)
  useNotificationRouting()
  useOnlineProbe()
  useQuestSync(userId)
  useLookSync(userId)
  useTodaySync(userId)
  useReadingSync(userId)
  useSessionSync(userId)

  useAutoLightFire(userId, hasCircle)
  const priming = usePushPriming(userId)

  // Refresh the push token once signed in (a no-op until the OS permission is granted: the prompt itself comes after
  // the user's first finished day or session) and keep the server's time zone current for streak days and reminders.
  useEffect(() => {
    if (!userId) return
    registerForPush(userId).catch((e) => console.warn('push registration', e))
    syncTimezone(userId).catch((e) => console.warn('timezone sync', e))
  }, [userId])

  // Launch warm-up: keep the splash up while Home's data and the last Bible
  // chapter load, so the first screen paints complete. Capped so a slow
  // network never traps the user on the splash (skeletons take over).
  const qc = useQueryClient()
  const circleId = circle.data?.id
  const [launched, setLaunched] = useState(false)
  useEffect(() => {
    if (launched || circle.isPending) return
    if (!circleId) return setLaunched(true)
    let done = false
    const finish = () => {
      if (!done) {
        done = true
        setLaunched(true)
      }
    }
    prefetchLaunchData(qc, circleId).finally(finish)
    const cap = setTimeout(finish, 2500)
    return () => clearTimeout(cap)
  }, [launched, circle.isPending, circleId, qc])

  useEffect(() => {
    if (launched && gate !== 'checking') markAppReady()
  }, [launched, gate])

  if (!launched || gate !== 'allow') return null // the splash is still covering the screen, or the trial screen is opening
  if (circle.isError)
    return <ErrorState message={circle.error.message} onRetry={() => circle.refetch()} />

  return (
    <View style={{ flex: 1 }}>
      <OfflineNotice topInset />
      <PushPrimingSheet visible={priming.asking} onAnswer={priming.answer} />
      <Stack
        screenOptions={{
          headerShown: false,
          headerTintColor: colors.Gold,
          headerTitleStyle: { fontFamily: typography.fontFamily.body },
          headerStyle: { backgroundColor: colors.paper },
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        {/* Explicit redirects: without them expo-router falls back to the shortest unguarded route name (it once picked Seeds over circle-setup). */}
        <Stack.Protected guard={!hasCircle} redirectTo="/today">
          <Stack.Screen name="circle-setup" />
        </Stack.Protected>

        {/* The tabs and the guided sessions work without a circle (a player who signed up alone); the Circle tab offers one. Only screens that read the circle stay behind the guard. */}
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="session" options={{ gestureEnabled: false }} />
        <Stack.Screen name="reader" />
        <Stack.Screen name="seeds" />
        <Stack.Screen name="streak" />
        <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen
          name="season-event"
          options={{ headerShown: true, title: 'Season', headerBackTitle: 'Quests' }}
        />

        <Stack.Protected guard={hasCircle} redirectTo="/circle-setup">
          <Stack.Screen name="bible" />
          <Stack.Screen
            name="reflect"
            options={{ presentation: 'modal', headerShown: true, title: 'Reflect' }}
          />
          <Stack.Screen
            name="prayer"
            options={{ presentation: 'modal', headerShown: true, title: 'Prayer request' }}
          />
          <Stack.Screen
            name="verse-reflections"
            options={{ presentation: 'modal', headerShown: true, title: 'Circle reflections' }}
          />
          <Stack.Screen
            name="guided"
            options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
          />
          <Stack.Screen
            name="celebrate"
            options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
          />
          <Stack.Screen
            name="chat"
            options={{ headerShown: true, title: 'Scripture', headerBackTitle: 'Home' }}
          />
          <Stack.Screen
            name="chat-history"
            options={{ presentation: 'modal', headerShown: true, title: 'Chats' }}
          />
        </Stack.Protected>

        {/* Account screens work with or without a circle (that's where you join or create one). */}
        <Stack.Screen
          name="profile"
          options={{ headerShown: true, title: 'Profile', headerBackTitle: 'Home' }}
        />
        {/* The closet asks before it drops a new look, so no swipe past the question: Close and Android back leave it. */}
        <Stack.Screen
          name="sheep-creator"
          options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
        />
        <Stack.Screen
          name="edit-profile"
          options={{ presentation: 'modal', headerShown: true, title: 'Edit profile' }}
        />
      </Stack>
    </View>
  )
}
