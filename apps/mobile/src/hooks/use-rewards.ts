import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { bindRewards, setBag, setGiftsOn } from '../lib/rewards'
import { fetchBag, hasGifts } from '../services/rewards'
import { qk } from './queries'

/**
 * Mounted once in the signed-in area. Claims the weekly quests and hears what is in the bag at the pasture, at the start and
 * whenever something was earned (everything that pays invalidates `qk.seeds`). Offline: what it heard last.
 */
export function useRewardsSync(userId: string | null) {
  bindRewards(userId) // silent and idempotent, so the first screen shows the last numbers
  const { data } = useQuery({
    queryKey: [...qk.seeds, 'bag', userId],
    queryFn: fetchBag,
    enabled: !!userId,
    staleTime: 0, // coming back to the app asks again
  })
  useEffect(() => {
    if (!userId || data === undefined) return
    setGiftsOn(!!data)
    if (data) setBag(userId, data)
  }, [userId, data])
}

/** Before sign-up: which reward the first lesson gives. Unreachable: what is known from last time. */
export function useGiftsProbe(on: boolean) {
  useEffect(() => {
    if (on) hasGifts().then(setGiftsOn, () => undefined)
  }, [on])
}
