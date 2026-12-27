import { useMemo } from 'react'
import { useSharedStreak, useStreakHistory } from './queries'
import { useReadingState } from './use-reading-state'
import { currentStreak } from '../lib/streak'
import { todayIso } from '../lib/study-day'
import { readStamps, viewOf } from '../lib/reading-state'
import { useRewardState } from '../lib/rewards'

/**
 * The streak and seed counts on the Study tab. A reading finished a moment ago shows at once (it is in the device's
 * state before the server confirms). The seeds are the mixed ones in the bag at the pasture; undefined on a server without gifts.
 * The streak is the circle's; on a server without the shared one, today's reading on top of the server history.
 * Undefined until the server has said it once: never a 0 that turns into something else. Null once asking has failed.
 */
export function useStudyStats() {
  const s = useReadingState()
  const past = useStreakHistory(),
    ours = useSharedStreak()
  const history = past.data,
    shared = ours.data
  const { on, bag } = useRewardState()
  const noStreak = ours.isError || past.isError ? null : undefined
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
    return { streak: streak ?? noStreak, seeds: on ? bag?.mixed : undefined }
  }, [s, history, shared, on, bag, noStreak])
}
