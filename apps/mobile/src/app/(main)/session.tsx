import { useEffect } from 'react'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { TabErrorBoundary } from '../../components/TabError'
import { SessionScreen } from '../../components/session/SessionScreen'
import { setTabBarHidden } from '../../lib/tab-bar'
import { isSessionId } from '../../lib/session-scripts'

export { TabErrorBoundary as ErrorBoundary }

/** A guided session (`/session?id=pray`; `&of=study`: the circle's study, which the daily reminder is about). Full-screen: no tab bar. Opened from a Today goal or a Daily quest. */
export default function Session() {
  const { id, of } = useLocalSearchParams<{ id?: string; of?: string }>()
  useEffect(() => {
    setTabBarHidden(true)
    return () => setTabBarHidden(false)
  }, [])
  if (!isSessionId(id)) return <Redirect href="/today" /> // a bad link: nothing to try again
  return (
    <>
      <StatusBar style="dark" />
      <SessionScreen id={id} ofStudy={of === 'study'} />
    </>
  )
}
