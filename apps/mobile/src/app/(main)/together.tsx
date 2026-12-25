import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'expo-router'
import { DayIn } from '../../components/streak/DayIn'
import { Repair } from '../../components/streak/Repair'
import { TabErrorBoundary } from '../../components/TabError'
import { getMoment, noteShown, setMoment } from '../../lib/moments'
import { useQueryClient } from '@tanstack/react-query'

export { TabErrorBoundary as ErrorBoundary }

/**
 * The streak's full-screen moments, one at a time. hooks/use-moments.ts decides which and when; the streak and Circle pages open
 * the repair themselves. Shown is seen: a relaunch or another phone does not bring it back. Opened with nothing to show (an old
 * link, a reload) it leaves again.
 */
export default function Together() {
  const router = useRouter()
  const qc = useQueryClient()
  const [m] = useState(getMoment)
  const left = useRef(false)
  const leave = useCallback(() => {
    if (left.current) return // a double tap must not close the page under this one
    left.current = true
    if (router.canGoBack()) router.back()
    else router.replace('/today')
  }, [router])

  useEffect(() => {
    if (!m) return leave()
    noteShown(m)
    return () => {
      setMoment(null)
      void qc.invalidateQueries({ queryKey: ['streak'] }) // tells the server what was seen
    }
  }, [m, leave, qc])

  if (!m) return null
  if (m.k === 'first' || m.k === 'roll')
    return <DayIn s={m.s} first={m.k === 'first'} onDone={leave} />
  return (
    <Repair
      s={m.s}
      start={m.k === 'repair' ? 'ask' : m.k === 'mended' ? 'thanks' : 'lost'}
      onDone={leave}
      onPasture={() => {
        if (left.current) return
        left.current = true
        router.dismissTo('/pasture')
      }}
    />
  )
}
