import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { useFonts } from 'expo-font'
import { useEffect } from 'react'
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query'
import { AppState } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { useAuthContext } from '../hooks/use-auth-context'
import AuthProvider from '../providers/auth-provider'
import AnimatedSplash from '../components/AnimatedSplash'
import { markAppReady } from '../lib/splash'
import { SuperwallRoot } from '../lib/superwall'
import { initAnalytics } from '../lib/analytics'
import { useOnboardingTail } from '../lib/onboarding-tail'

initAnalytics()
SplashScreen.preventAutoHideAsync()
// <AnimatedSplash /> is an identical copy of the native splash, so swap instantly.
SplashScreen.setOptions({ duration: 0, fade: false })

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 2 },
  },
})

// Refetch stale data when the app returns to the foreground.
AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'))

function RootNavigator() {
  const { isLoggedIn, isLoading } = useAuthContext()
  // Steps 13 and 14 of onboarding happen signed in, so the auth screens stay reachable while the tail is open.
  const onboardingTail = useOnboardingTail()

  const [fontsLoaded, fontError] = useFonts({
    Nunito_600SemiBold: require('../../assets/fonts/Nunito_600SemiBold.ttf'),
    Nunito_800ExtraBold: require('../../assets/fonts/Nunito_800ExtraBold.ttf'),
  })

  // Signed-out users go straight to onboarding. Signed-in users keep the splash
  // up until (main) has loaded their circle — see (main)/_layout.tsx.
  useEffect(() => {
    if ((fontsLoaded || fontError) && !isLoading && !isLoggedIn) {
      markAppReady()
    }
  }, [fontsLoaded, fontError, isLoading, isLoggedIn])

  // Drop cached server data when the user signs out.
  useEffect(() => {
    if (!isLoggedIn) queryClient.clear()
  }, [isLoggedIn])

  if ((!fontsLoaded && !fontError) || isLoading) {
    return null
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Once signed in, leave onboarding for /today (unless the account was made a moment ago: sending the invites and
          the trial are still ahead). Without redirectTo, expo-router falls back to "/", which only (auth)/index serves,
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
