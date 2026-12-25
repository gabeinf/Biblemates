import { useMemo } from 'react'
import { useSeedBalance, useSharedStreak, useStreakHistory } from './queries'
import { useReadingState } from './use-reading-state'
import { currentStreak } from '../lib/streak'
import { todayIso } from '../lib/study-day'
import { pendingFirsts, pendingSeeds, readStamps, viewOf } from '../lib/reading-state'
import { useRewardState } from '../lib/rewards'

/**
 * The streak and seed counts on the Study tab. A reading finished a moment ago shows at once (it is in the device's
 * state before the server confirms): the seeds
 * (mixed seeds in the bag at the pasture, or the old balance) add what is still on its way. Once the server confirms, both
 * queries refresh and the same numbers come from there.
 * The streak is the circle's; on a server without the shared one, today's reading on top of the server history.
 * Undefined until the server has said it once: never a 0 that turns into something else.
 */
export function useStudyStats() {
  const s = useReadingState()
  const history = useStreakHistory().data
  const shared = useSharedStreak().data
  const { on, known, bag } = useRewardState()
  const balance = useSeedBalance(!!known && !on).data
  return useMemo(
    () => ({
      streak:
        shared === null
          ? history &&
            currentStreak(
              [...history.completedAt, ...readStamps(viewOf(s))],
              todayIso(),
              history.frozen,
            )
          : shared?.n,
      seeds: on
        ? bag
          ? bag.mixed + pendingFirsts(s, bag.read)
          : undefined
        : balance === undefined
          ? undefined
          : balance + pendingSeeds(s),
    }),
    [s, history, shared, balance, on, bag],
  )
}
