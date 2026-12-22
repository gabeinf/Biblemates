import { useEffect } from 'react'
import { StatusBar } from 'expo-status-bar'
import { useNavigation } from 'expo-router'

/**
 * The phone's clock and battery on a tab. iOS reads the style from the stack screen, not from `<StatusBar>`: the app is
 * built with per-screen control. The tab's parent is that screen; on leaving it goes back to the app's dark.
 */
export function TabStatusBar({ focused, style }: { focused: boolean; style: 'light' | 'dark' }) {
  const navigation = useNavigation()
  useEffect(() => {
    const screen = focused ? navigation.getParent() : undefined
    if (!screen) return
    const set = (statusBarStyle: 'light' | 'dark') =>
      screen.setOptions({ statusBarStyle } as object)
    set(style)
    return () => set('dark')
  }, [focused, style, navigation])
  return focused ? <StatusBar style={style} /> : null
}
