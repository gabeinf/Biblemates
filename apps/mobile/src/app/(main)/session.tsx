import { useEffect } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'
import { TabError, TabErrorBoundary } from '../../components/TabError'
import { SessionScreen } from '../../components/session/SessionScreen'
import { setTabBarHidden } from '../../lib/tab-bar'
import { isSessionId } from '../../lib/session-scripts'

export { TabErrorBoundary as ErrorBoundary }

/** A guided session (`/session?id=pray`). Full-screen: no tab bar. Opened from a Today goal or a Daily quest. */
export default function Session() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const [fontsReady, fontError] = useFonts({
    Rubik_400Regular,
    Rubik_500Medium,
    Rubik_600SemiBold,
    Rubik_700Bold,
    Rubik_800ExtraBold_Italic,
  })
  useEffect(() => {
    setTabBarHidden(true)
    return () => setTabBarHidden(false)
  }, [])
  if (!isSessionId(id)) return <TabError onRetry={() => undefined} />
  // Text is measured once: laying it out before Rubik is ready clips the first words, so wait for the font.
  if (!fontsReady && !fontError) return <View style={{ flex: 1 }} />
  return (
    <>
      <StatusBar style="dark" />
      <SessionScreen id={id} />
    </>
  )
}
