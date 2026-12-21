import { useEffect } from 'react'
import { Stack, useRouter } from 'expo-router'
import { useFonts } from 'expo-font'
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { Rubik_800ExtraBold } from '@expo-google-fonts/rubik/800ExtraBold'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'
import { BackHandler, Platform, View } from 'react-native'
import { useCurrentStep, useOnboardingNav } from '../../../hooks/use-onboarding'
import { colors } from '../../../theme/tokens'

/**
 * Onboarding is full-screen: no global header or progress bar. Each step draws only its own chrome (the lesson's ×
 * and bar, a back chevron on steps 8 to 12) and its own safe areas (components/onboarding/Screen).
 */
export default function OnboardingLayout() {
  const step = useCurrentStep()
  const { goBack } = useOnboardingNav()
  const router = useRouter()

  // The sheep screens are drawn in Rubik, which the app's root layout does not load.
  const [fontsReady, fontError] = useFonts({
    Rubik_400Regular,
    Rubik_500Medium,
    Rubik_600SemiBold,
    Rubik_700Bold,
    Rubik_800ExtraBold,
    Rubik_800ExtraBold_Italic,
  })

  // Android back: let the stack pop when it can; with no history (a deep link) go to the previous step like the
  // chevron, instead of leaving the app. After sign-up (13, 14) there is nowhere to go back to.
  useEffect(() => {
    if (Platform.OS !== 'android') return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // The peek (1) is where the flow starts, so back leaves the app as usual.
      if (step === 1) return false
      if (step === 13 || step === 14) return true
      if (router.canGoBack()) return false
      goBack()
      return true
    })
    return () => sub.remove()
  }, [router, goBack, step])

  if (!fontsReady && !fontError) return <View style={{ flex: 1, backgroundColor: colors.paper }} />

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // Onboarding never slides: each step fades in and its content eases in after it, so the flow reads as one
        // continuous moment, splash included.
        animation: 'fade',
        // iOS swipe-back also crossfades instead of falling back to the default slide.
        animationMatchesGesture: true,
        // After the account exists there is nothing to swipe back to.
        gestureEnabled: step !== 13 && step !== 14,
        contentStyle: { backgroundColor: colors.paper },
      }}
    />
  )
}
