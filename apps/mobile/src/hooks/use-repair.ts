import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { SharedStreak } from '../lib/shared-streak'
import { giftRepair } from '../services/streak'
import { qk, sharedStreakQuery } from './queries'
import { useAuthContext } from './use-auth-context'
import { payRepair } from './use-pasture'

/**
 * How a try ended, by the server's own word: `mended` by me, `beaten` by someone who mended it first, `late`: its time is over,
 * `poor`: too few coins, `failed`: not known, nothing taken as far as we can tell. `now`: the streak after it.
 */
export type RepairEnd = {
  end: 'mended' | 'beaten' | 'late' | 'poor' | 'failed'
  now?: SharedStreak
}
/** After this a try counts as failed and may be repeated: a day is mended, and paid for, once. */
const GIVE_UP_MS = 15_000

export function useRepair() {
  const qc = useQueryClient()
  const { userId } = useAuthContext()
  return useCallback(
    async (s: SharedStreak, gifted: boolean): Promise<RepairEnd> => {
      const day = s.repair?.day
      if (!userId || !day) return { end: 'failed' }
      let timer: ReturnType<typeof setTimeout> | undefined
      const late = new Promise<never>((_, no) => {
        timer = setTimeout(() => no(new Error('timeout')), GIVE_UP_MS)
      })
      const work = async (): Promise<RepairEnd> => {
        let why = ''
        try {
          await (gifted ? giftRepair(day) : payRepair(userId, day))
        } catch (e) {
          why = e instanceof Error ? e.message : ' '
        }
        // Whatever the answer was, or if it got lost: the streak itself says who mended the day.
        // An answer that is on its way already may be older than the repair.
        const q = sharedStreakQuery(userId)
        await qc.cancelQueries({ queryKey: q.queryKey })
        const now = await qc.fetchQuery({ ...q, retry: false })
        void qc.invalidateQueries({ queryKey: ['circleTonight'] })
        void qc.invalidateQueries({ queryKey: qk.seeds })
        if (!now) return { end: 'failed' }
        if (now.days[day] === 'repaired' || now.days[day] === 'complete')
          return { end: !why || now.fixed?.me ? 'mended' : 'beaten', now }
        if (now.repair?.day !== day) return { end: 'late', now }
        return { end: /bad coins|no repair/.test(why) ? 'poor' : 'failed', now }
      }
      try {
        return await Promise.race([work(), late])
      } catch {
        return { end: 'failed' }
      } finally {
        clearTimeout(timer)
      }
    },
    [qc, userId],
  )
}
