import { useRef } from 'react'
import { useRouter } from 'expo-router'
import { setMoment } from '../lib/moments'
import type { SharedStreak } from '../lib/shared-streak'

/** Opens the repair screen from the streak and Circle pages, for as long as the day can be mended. */
export function useOpenRepair(s: SharedStreak) {
  const router = useRouter()
  const last = useRef(0)
  return () => {
    if (Date.now() - last.current < 1000) return // a double tap
    last.current = Date.now()
    setMoment({ k: 'repair', s })
    router.push('/together')
  }
}
