import { useEffect } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { TabError, TabErrorBoundary } from '../../components/TabError'
import { SessionScreen } from '../../components/session/SessionScreen'
import { setTabBarHidden } from '../../lib/tab-bar'
import { isSessionId } from '../../lib/session-scripts'

export { TabErrorBoundary as ErrorBoundary }

/** A guided session (`/session?id=pray`). Full-screen: no tab bar. Opened from a Today goal or a Daily quest. */
export default function Session() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  useEffect(() => {
    setTabBarHidden(true)
    return () => setTabBarHidden(false)
  }, [])
  if (!isSessionId(id)) return <TabError onRetry={() => undefined} />
  return (
    <>
      <StatusBar style="dark" />
      <SessionScreen id={id} />
    </>
  )
}
