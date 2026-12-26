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
 * Undefined until the server has said it once: never a 0 that turns into something else. Null once asking has failed.
 */
export function useStudyStats() {
  const s = useReadingState()
  const past = useStreakHistory(),
    ours = useSharedStreak()
  const history = past.data,
    shared = ours.data
  const { on, known, bag } = useRewardState()
  const old = useSeedBalance(!!known && !on),
    balance = old.data
  const noStreak = ours.isError || past.isError ? null : undefined,
    noSeeds = old.isError || past.isError ? null : undefined
  return useMemo(() => {
    const streak =
      shared === null
        ? history &&
          currentStreak(
            [...history.completedAt, ...readStamps(viewOf(s))],
            todayIso(),
            history.frozen,
          )
        : shared?.n
    const seeds = on
      ? bag && bag.mixed + pendingFirsts(s, bag.read)
      : balance === undefined
        ? undefined
        : balance + pendingSeeds(s)
    return { streak: streak ?? noStreak, seeds: seeds ?? noSeeds }
  }, [s, history, shared, balance, on, bag, noStreak, noSeeds])
}
