import { todayIso } from './study-day'

/** Local YYYY-MM-DD for an ISO timestamp (the user's own calendar, like `todayIso`). */
const dayOf = (iso: string) => todayIso(new Date(iso))

function shift(isoDay: string, delta: number) {
  const [y, m, d] = isoDay.split('-').map(Number)
  return todayIso(new Date(y, m - 1, d + delta))
}

/**
 * Consecutive days (ending today, or yesterday if today isn't read yet) with at least one completion.
 * A `frozen` day keeps the run unbroken without counting. Mirrors SQL `current_streak`.
 */
export function currentStreak(completedAt: readonly string[], today = todayIso(), frozen: readonly string[] = []) {
  const done = new Set(completedAt.map(dayOf))
  const days = new Set([...done, ...frozen])
  let cursor = days.has(today) ? today : shift(today, -1)
  let n = 0
  while (days.has(cursor)) {
    if (done.has(cursor)) n++
    cursor = shift(cursor, -1)
  }
  return n
}

/** One freeze per rolling 7 days: free again once the last one is 7+ days old. Mirrors SQL `use_streak_freeze`. */
export function freezeAvailable(frozen: readonly string[], today = todayIso()) {
  const weekAgo = shift(today, -7)
  return !frozen.some((d) => d > weekAgo)
}
