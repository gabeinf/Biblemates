import { Stack, useRouter } from 'expo-router'
import { markAppReady } from '../../lib/splash'
import { useEffect, useState } from 'react'
import { useEntitlementGate } from '../../hooks/use-entitlement'
import { setOnboardingTail } from '../../lib/onboarding-tail'
import { Pressable, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useAuthContext } from '../../hooks/use-auth-context'
import { useNotificationRouting } from '../../hooks/use-notification-routing'
import {
  useCircleChanges,
  useCircleRealtime,
  useCircleStudy,
  useMyCircle,
  useSharedStreak,
} from '../../hooks/queries'
import { useMoments } from '../../hooks/use-moments'
import { useHold } from '../../lib/moments'
import { useWarmTabs } from '../../hooks/use-warm-tabs'
import { useReadingStatus } from '../../hooks/use-reading-state'
import { warmSheep } from '../../components/SheepPfp'
import { TabError } from '../../components/TabError'
import { registerForPush, syncTimezone } from '../../services/notifications'
import { CircleNews } from '../../components/circle/CircleNews'
import { PushPrimingSheet } from '../../components/PushPrimingSheet'
import { usePushPriming } from '../../hooks/use-push-priming'
import { useAutoLightFire, useTonightEarly } from '../../hooks/use-circle-fire'
import { rubik } from '../../components/quests/parts'
import { OfflineNotice } from '../../components/OfflineNotice'
import { checkOnline, useIsOnline, useOnlineProbe } from '../../lib/online'
import { useCircleQuest } from '../../hooks/use-circle-quest'
import { useQuestSync } from '../../hooks/use-quests'
import { useLookSync } from '../../hooks/use-my-look'
import { useTodaySync } from '../../hooks/use-today-sync'
import { useReadingSync } from '../../hooks/use-reading-sync'
import { useReadingMinutes } from '../../hooks/use-reading-minutes'
import { useRewardsSync } from '../../hooks/use-rewards'
import { readerMoved } from '../../lib/reading-minutes'
import { useSeasonSync } from '../../hooks/use-season'
import { useSessionSync } from '../../hooks/use-session-sync'
import { cc } from '../../theme/circle'
import { colors, typography } from '../../theme/tokens'

/** The longest the splash waits for the first tab's data; after that its placeholders do. */
export const LAUNCH_CAP_MS = 2500

const LinkedBack = ({ to = 'Today', onPress }: { to?: string; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`Back to ${to}`}
    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
  >
    <Ionicons name="chevron-back" size={24} color={colors.Gold} />
  </Pressable>
)

/** By itself, so a turned page does not render the whole layout again. */
function ReadingClock({ userId }: { userId: string | null }) {
  useReadingMinutes(userId)
  return null
}

/** By itself for the same reason: it follows the route. */
function CircleQuest({ userId }: { userId: string | null }) {
  useCircleQuest(userId)
  return null
}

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
  useNotificationRouting()
  useOnlineProbe()
  useTonightEarly(userId, circle.data === null)
  useQuestSync(userId)
  useLookSync(userId)
  useTodaySync(userId)
  useReadingSync(userId)
  useSessionSync(userId)
  useRewardsSync(userId)
  useSeasonSync(userId)

  const shared = useSharedStreak().data
  useAutoLightFire(userId, hasCircle && shared === null)

  // Refresh the push token once signed in (a no-op until the OS permission is granted: the prompt itself comes after
  // the user's first finished day or session) and keep the server's time zone current for streak days and reminders.
  useEffect(() => {
    if (!userId) return
    registerForPush(userId).catch((e) => console.warn('push registration', e))
    syncTimezone(userId).catch((e) => console.warn('timezone sync', e))
  }, [userId])

  // Launch: the splash stays until Today can paint whole, from what is saved on the device or from the server. Once open,
  // the tabs stay open: whatever fails later is said inside them, over what they already show.
  const circleId = circle.data?.id
  const study = useCircleStudy(circleId)
  const plans = useReadingStatus()
  const online = useIsOnline()
  const [sheep, setSheep] = useState(false)
  const [capped, setCapped] = useState(false)
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    void warmSheep().then(() => setSheep(true))
    const cap = setTimeout(() => setCapped(true), LAUNCH_CAP_MS)
    return () => clearTimeout(cap)
  }, [])
  const ready =
    sheep &&
    plans !== 'waiting' &&
    circle.data !== undefined &&
    (!circleId || study.data !== undefined || study.isError)
  const nothing = circle.data === undefined && (circle.isError || !online) // no connection, and nothing saved
  if (!opened && gate === 'allow' && (ready || (capped && !nothing))) setOpened(true)
  const lost = !opened && gate === 'allow' && capped && nothing
  useWarmTabs(opened, userId, circleId)
  // One full-screen thing at a time; everyone finishing the study is one of them.
  const moments = useMoments(userId, opened && gate === 'allow')
  useCircleRealtime(circleId, moments.onMilestone)
  useCircleChanges(circleId, circle.data?.open !== undefined)
  const priming = usePushPriming(userId, moments.clear)
  useHold(priming.asking)

  useEffect(() => {
    if (opened || lost || gate === 'trial') markAppReady()
  }, [opened, lost, gate])

  const retry = () => {
    void checkOnline() // queries wait while we think we are offline: look again
    void circle.refetch()
  }
  if (lost)
    return (
      <View style={{ flex: 1 }}>
        <OfflineNotice topInset />
        <TabError onRetry={retry} />
      </View>
    )
  if (!opened || gate !== 'allow') return null // the splash is still covering the screen, or the trial screen is opening

  return (
    // a scroll begins with a touch too
    <View style={{ flex: 1 }} onTouchStart={() => readerMoved()}>
      <ReadingClock userId={userId} />
      <CircleQuest userId={userId} />
      <OfflineNotice topInset />
      {userId && <CircleNews blocked={priming.asking} />}
      <PushPrimingSheet visible={priming.asking} onAnswer={priming.answer} />
      <Stack
        screenOptions={({ navigation }) => ({
          // opened by a link there is nothing behind it, and so no back button of its own
          ...(!navigation.canGoBack() && {
            headerLeft: () => <LinkedBack onPress={() => router.replace('/today')} />,
          }),
          headerShown: false,
          headerTintColor: colors.Gold,
          headerTitleStyle: { fontFamily: typography.fontFamily.body },
          headerStyle: { backgroundColor: colors.paper },
          contentStyle: { backgroundColor: colors.paper },
        })}
      >
        {/* Explicit redirects: without them expo-router falls back to the shortest unguarded route name (it once picked Seeds over circle-setup). */}
        <Stack.Protected guard={circle.data === null} redirectTo="/today">
          <Stack.Screen name="circle-setup" />
        </Stack.Protected>

        {/* The tabs and the guided sessions work without a circle (a player who signed up alone); the Circle tab offers one. Only screens that read the circle stay behind the guard. */}
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="session" options={{ gestureEnabled: false }} />
        <Stack.Screen name="reader" />
        <Stack.Screen name="notes" />
        <Stack.Screen name="seeds" />
        <Stack.Screen name="streak" />
        <Stack.Screen
          name="together"
          options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal' }} />

        <Stack.Protected
          guard={hasCircle}
          // not known yet is not "none": Today, not the invitation to start one
          redirectTo={circle.data === null ? '/circle-setup' : '/today'}
        >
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
          options={({ navigation }) => ({
            headerShown: true,
            title: 'Settings',
            headerBackButtonDisplayMode: 'minimal',
            headerStyle: { backgroundColor: cc.panel },
            headerShadowVisible: false,
            headerTintColor: cc.name,
            headerTitleStyle: { fontFamily: rubik[700] },
            contentStyle: { backgroundColor: cc.panel },
            ...(!navigation.canGoBack() && {
              headerLeft: () => (
                <LinkedBack to="Circle" onPress={() => router.replace('/circle')} />
              ),
            }),
          })}
        />
        {/* The closet asks before it drops a new look, so no swipe past the question: Close and Android back leave it. */}
        <Stack.Screen
          name="sheep-creator"
          options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
        />
      </Stack>
    </View>
  )
}
