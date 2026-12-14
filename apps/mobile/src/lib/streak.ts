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

const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365]
/** The next round number above `streak`; past the last one, the next multiple of 365. */
export function nextMilestone(streak: number) {
  return MILESTONES.find((m) => m > streak) ?? (Math.floor(streak / 365) + 1) * 365
}

/** Longest run of consecutive days (frozen days bridge a gap without counting), ever. */
export function bestStreak(completedAt: readonly string[], frozen: readonly string[] = []) {
  const done = new Set(completedAt.map(dayOf))
  let best = 0
  let run = 0
  let prev: string | undefined
  for (const d of [...new Set([...done, ...frozen])].sort()) {
    run = prev && shift(prev, 1) === d ? run : 0
    if (done.has(d)) run++
    best = Math.max(best, run)
    prev = d
  }
  return best
}

export type CalendarCell = { iso: string; day: number; state: 'done' | 'frozen' | 'none'; future: boolean }

/** Sunday-first weeks for a month (`month` is 0-based); `null` pads the first and last week. */
export function monthGrid(
  year: number,
  month: number,
  completedAt: readonly string[],
  frozen: readonly string[] = [],
  today = todayIso(),
): (CalendarCell | null)[][] {
  const done = new Set(completedAt.map(dayOf))
  const cells: (CalendarCell | null)[] = Array(new Date(year, month, 1).getDay()).fill(null)
  const length = new Date(year, month + 1, 0).getDate()
  for (let day = 1; day <= length; day++) {
    const iso = todayIso(new Date(year, month, day))
    cells.push({ iso, day, state: done.has(iso) ? 'done' : frozen.includes(iso) ? 'frozen' : 'none', future: iso > today })
  }
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7))
}
