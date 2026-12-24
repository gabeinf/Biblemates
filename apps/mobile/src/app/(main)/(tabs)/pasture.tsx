import { useEffect, useState } from 'react'
import { StyleSheet } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useIsFocused, useLocalSearchParams } from 'expo-router'
import { Pasture as Game } from '../../../components/pasture/load'
import { useUi } from '../../../components/pasture/store'
import { TabError, TabErrorBoundary } from '../../../components/TabError'
import { useUserId } from '../../../hooks/use-auth-context'
import { usePasture } from '../../../hooks/use-pasture'
import { setTabBarHidden, setTabBarTint } from '../../../lib/tab-bar'
import { PASTURE_NIGHT, PASTURE_WAIT } from '../../../theme/tab-bar'

export { TabErrorBoundary as ErrorBoundary }

export default function PastureTab() {
  const { scene } = useLocalSearchParams<{ scene?: string }>()
  const userId = useUserId()
  if (__DEV__ && scene) return <Checked key={scene} scene={scene} />
  return <Played key={userId} userId={userId} />
}

/** The player's own farm. */
function Played({ userId }: { userId: string }) {
  const focused = useIsFocused()
  const { ready, failed, retry } = usePasture(userId, focused)
  usePastureBar(focused && ready)
  if (ready) return <Game focused={focused} />
  return failed ? <TabError onRetry={retry} /> : <Wait />
}

/** A named state of the design, for checking beside its reference picture. */
function Checked({ scene }: { scene: string }) {
  const focused = useIsFocused()
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!__DEV__) return // a require under __DEV__ stays out of release bundles
    const { openScene } =
      require('../../../components/pasture/scenes') as typeof import('../../../components/pasture/scenes')
    const t = setTimeout(() => {
      if (!openScene(scene === 'art' ? 'farm-day' : scene)) console.warn(`no scene "${scene}"`)
      setReady(true)
    })
    return () => clearTimeout(t)
  }, [scene])
  usePastureBar(focused && ready)
  return ready ? <Game focused={focused} artCheck={scene === 'art'} /> : <Wait />
}

const Wait = () => (
  <LinearGradient
    testID="pasture-wait"
    colors={PASTURE_WAIT}
    locations={[0, 0.32, 0.32, 1]}
    style={StyleSheet.absoluteFill}
  >
    <StatusBar style="dark" />
  </LinearGradient>
)

/** The tab bar slides away and darkens as the store says, and is itself again on every other tab. */
function usePastureBar(on: boolean) {
  const shows = useUi((s) => s.bar)
  const phase = useUi((s) => s.phase)
  useEffect(() => {
    if (!on) return
    setTabBarHidden(!shows)
    setTabBarTint(PASTURE_NIGHT[phase] ?? null)
    return () => {
      setTabBarHidden(false)
      setTabBarTint(null)
    }
  }, [on, shows, phase])
}
