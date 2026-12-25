/**
 * The streak page's calendar and milestones, and the personal streak of a server without the shared one (shared-streak.ts).
 */
import type { StreakDay } from './shared-streak'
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

/** The personal days as the shared streak words them. */
export const ownDays = (
  completedAt: readonly string[],
  frozen: readonly string[],
): Record<string, StreakDay> => ({
  ...Object.fromEntries(frozen.map((d) => [d, 'repaired'] as const)),
  ...Object.fromEntries(completedAt.map((t) => [dayOf(t), 'complete'] as const)),
})

export type CalendarCell = { iso: string; day: number; state?: StreakDay; future: boolean }

/** Sunday-first weeks for a month (`month` is 0-based); `null` pads the first and last week. */
export function monthGrid(
  year: number,
  month: number,
  days: Readonly<Record<string, StreakDay>>,
  today = todayIso(),
): (CalendarCell | null)[][] {
  const cells: (CalendarCell | null)[] = Array(new Date(year, month, 1).getDay()).fill(null)
  const length = new Date(year, month + 1, 0).getDate()
  for (let day = 1; day <= length; day++) {
    const iso = todayIso(new Date(year, month, day))
    cells.push({ iso, day, state: days[iso], future: iso > today })
  }
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7))
}
