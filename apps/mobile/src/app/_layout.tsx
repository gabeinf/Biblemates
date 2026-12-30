import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { useFonts } from 'expo-font'
import { useEffect } from 'react'
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query'
import { AppState, Platform, Settings } from 'react-native'
import { ProGate } from '../components/ProGate'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { useAuthContext } from '../hooks/use-auth-context'
import AuthProvider from '../providers/auth-provider'
import AnimatedSplash from '../components/AnimatedSplash'
import { MissingSettings } from '../components/MissingSettings'
import { markAppReady } from '../lib/splash'
import { missingSettings } from '../lib/supabase'
import { SuperwallRoot } from '../lib/superwall'
import { initAnalytics } from '../lib/analytics'
import { useOnboardingTail } from '../lib/onboarding-tail'
import { bindClothes } from '../lib/closet'
import { bindLook } from '../lib/look-store'
import { bindSaved, flushSaved, keepSaved } from '../lib/saved-queries'
import { retryQuick } from '../lib/time-limit'
import { warmSheep } from '../components/SheepPfp'
import { clearWelcome } from '../lib/welcome-store'
import { FONTS } from '../theme/fonts'

initAnalytics()
SplashScreen.preventAutoHideAsync()
// <AnimatedSplash /> is an identical copy of the native splash, so swap instantly.
SplashScreen.setOptions({ duration: 0, fade: false })

const queryClient = new QueryClient({
  defaultOptions: {
    // What was shown once stays known until sign-out: a tab opened late never falls back to placeholders.
    queries: {
      staleTime: 30_000,
      retry: retryQuick,
      gcTime: Infinity,
      // Offline a request fails, and the screen says so with "Try again". The default would hold it back and load for ever.
      networkMode: 'always',
      refetchOnReconnect: true,
    },
    mutations: { networkMode: 'always' },
  },
})
keepSaved(queryClient)
void warmSheep()

// Refetch stale data when the app returns to the foreground.
AppState.addEventListener('change', (state) => {
  focusManager.setFocused(state === 'active')
  if (state !== 'active') flushSaved()
})

// One-launch iOS Debug preview. Do not read or write an account's dismissal preference.
const previewGate =
  __DEV__ && Platform.OS === 'ios' && Settings.get('BiblematesPreview') === 'paywall'

function RootNavigator() {
  const { isLoggedIn, isLoading, userId } = useAuthContext()
  // Step 13 of onboarding comes signed in, so the auth screens stay reachable while the tail is open.
  const onboardingTail = useOnboardingTail()

  const [fontsLoaded, fontError] = useFonts(FONTS)

  // The last known answers of this account, ready before its first screen; on sign-out everything cached goes.
  if (!isLoading) bindSaved(queryClient, userId)
  useEffect(() => {
    if (isLoading) return
    bindLook(userId)
    bindClothes(userId)
    if (!userId) clearWelcome()
  }, [isLoading, userId])

  // Signed-out users go straight to onboarding. Signed-in users keep the splash
  // up until the first tab can paint — see (main)/_layout.tsx.
  useEffect(() => {
    if ((fontsLoaded || fontError) && !isLoading && (!isLoggedIn || previewGate)) {
      markAppReady()
    }
  }, [fontsLoaded, fontError, isLoading, isLoggedIn])

  if ((!fontsLoaded && !fontError) || isLoading) {
    return null
  }

  if (previewGate) {
    return <ProGate pro={{ open: false, store: 'answered', known: null }} />
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Once signed in, leave onboarding for /today (unless the account was made a moment ago: sending the invites is
          still ahead). Without redirectTo, expo-router falls back to "/", which only (auth)/index serves,
          so it's unmatched. With no circle yet, (main)'s own guard sends /today on to /circle-setup. */}
      <Stack.Protected guard={!isLoggedIn || onboardingTail} redirectTo="/today">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen name="(main)" options={{ animation: 'fade' }} />
      </Stack.Protected>
    </Stack>
  )
}

export default function RootLayout() {
  if (missingSettings.length) return <MissingSettings names={missingSettings} />
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Keyboard-aware layouts (sticky footers, scroll-to-input) need this at the root. See CLAUDE.md. */}
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <SuperwallRoot>
              <StatusBar style="dark" />
              <RootNavigator />
              <AnimatedSplash />
            </SuperwallRoot>
          </AuthProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  )
}
