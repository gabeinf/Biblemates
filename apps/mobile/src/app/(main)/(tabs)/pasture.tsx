import { useCallback, useEffect, useState } from 'react'
import { useIsFocused, useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { Pasture as Game } from '../../../components/pasture/load'
import { hasCloset, useUi } from '../../../components/pasture/store'
import { PastureWait } from '../../../components/pasture/Wait'
import { TabError, TabErrorBoundary } from '../../../components/TabError'
import { useUserId } from '../../../hooks/use-auth-context'
import { usePasture } from '../../../hooks/use-pasture'
import { setTabBarHidden } from '../../../lib/tab-bar'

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
  const { asked, alone, used } = useClosetRequest(focused, ready, failed)
  // While the closet opens by itself the farm waits undrawn: a night or a story starts when the player comes to see it.
  const [drawn, setDrawn] = useState(false)
  if (ready && focused && !alone && !drawn) setDrawn(true)
  usePastureBar(focused && ready)
  if (ready)
    return drawn ? (
      <Game focused={focused} asked={asked && !alone} onTaken={used} />
    ) : (
      <PastureWait />
    )
  return failed ? <TabError onRetry={retry} /> : <PastureWait />
}

/**
 * `/pasture?open=closet`, used once: the farm takes the player to the closet at home (`asked`, until it has begun), or it opens
 * by itself, over Today, when there is no farm or no house to go into (`alone`). Leaving the tab before that takes it back.
 */
function useClosetRequest(focused: boolean, ready: boolean, failed: boolean) {
  const router = useRouter()
  const navigation = useNavigation()
  const asked = useLocalSearchParams<{ open?: string }>().open === 'closet'
  const home = useUi(hasCloset)
  const alone = asked && !(ready && home)
  const used = useCallback(() => navigation.setParams({ open: undefined } as never), [navigation])
  useEffect(() => {
    if (!asked) return
    if (!focused) return used()
    if (!alone || (!ready && !failed)) return
    // a farm saved on the device opens a moment after the server has failed
    const t = setTimeout(() => {
      router.navigate('/today')
      router.navigate('/sheep-creator')
    })
    return () => clearTimeout(t)
  }, [asked, alone, focused, ready, failed, used, router])
  return { asked, alone, used }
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
  return ready ? <Game focused={focused} artCheck={scene === 'art'} /> : <PastureWait />
}

/** The tab bar slides away as the store says, and is there again on every other tab. */
function usePastureBar(on: boolean) {
  const shows = useUi((s) => s.bar)
  useEffect(() => {
    if (!on) return
    setTabBarHidden(!shows)
    return () => setTabBarHidden(false)
  }, [on, shows])
}
