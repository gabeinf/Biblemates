/**
 * Quests: definitions and the pure rules (no storage, no React). Every function takes the clock as an argument
 * so reset boundaries are testable. State lives in lib/quest-store.ts.
 * Crate tiers and amounts mirror the SQL in supabase/migrations/20261218120000_quest_crates.sql.
 */

import { qc } from '../theme/quests'
export const SEEDS_PER_QUEST = 5
export const DAILY_TOTAL = 5

export type DailyQuestId =
  'read-luke-2' | 'answer-question' | 'memorize-verse' | 'practice-gratitude' | 'circle-prayed'

export type QuestIcon = 'book' | 'spark' | 'pray' | 'flame'

/** The four card quests, in card order (2 x 2). The Circle quest is the wide fifth card. */
export const DAILY_QUESTS: readonly {
  id: DailyQuestId
  title: string
  tile: string
  icon: QuestIcon
}[] = [
  { id: 'read-luke-2', title: 'Read Luke 2', tile: qc.tileBook, icon: 'book' },
  { id: 'answer-question', title: 'Answer one question', tile: qc.tileAnswer, icon: 'spark' },
  { id: 'memorize-verse', title: 'Memorize a verse', tile: qc.tileVerse, icon: 'spark' },
  { id: 'practice-gratitude', title: 'Practice gratitude', tile: qc.tilePray, icon: 'pray' },
]
export const CIRCLE_QUEST = {
  id: 'circle-prayed',
  title: 'Pray for Rachel’s exam',
  subtitle: 'Circle quest',
} as const

/** Crates open at 2 / 4 / 5 finished quests. `fraction` is where the crate sits on the harvest bar. */
export const CRATES = [
  { tier: 0, need: 2, seeds: 10, fraction: 0.4 },
  { tier: 1, need: 4, seeds: 20, fraction: 0.8 },
  { tier: 2, need: 5, seeds: 40, fraction: 1 },
] as const

export type WeeklyId = 'read-word' | 'pray' | 'circle-fire'
export const WEEKLY_QUESTS: readonly {
  id: WeeklyId
  title: string
  target: number
  seeds: number
  tile: string
  icon: QuestIcon
}[] = [
  {
    id: 'read-word',
    title: 'Read the Word 5 days',
    target: 5,
    seeds: 25,
    tile: qc.tileBook,
    icon: 'book',
  },
  { id: 'pray', title: 'Pray 3 times', target: 3, seeds: 15, tile: qc.tilePray, icon: 'pray' },
  {
    id: 'circle-fire',
    title: 'Light the Circle fire 5 nights',
    target: 5,
    seeds: 30,
    tile: qc.gold,
    icon: 'flame',
  },
]

/**
 * The first season as the phone alone knows it, for a server without `seasons` (lib/season.ts has the real one).
 * Local dates, so "ends" is local midnight.
 */
export const SEASON = {
  id: 'road-to-bethlehem-2026',
  title: 'The Road to Bethlehem',
  stops: 14,
  starts: new Date(2026, 11, 14),
  ends: new Date(2027, 0, 4),
} as const

/** A crate claim that has been opened on the device but not yet paid by the server. `done` is the quest count at claim time. */
export type PendingClaim = { day: string; tier: number; done: number }

export type QuestState = {
  /** Local day (YYYY-MM-DD) the daily fields belong to. */
  day: string
  done: DailyQuestId[]
  /** Crate tiers opened today. */
  claimed: number[]
  /** Start (Sunday) of the week the weekly fields belong to. */
  week: string
  readDays: string[]
  prayers: number
  fireNights: string[]
  season: string
  /** Local days with at least one finished daily quest. */
  seasonDays: string[]
  pending: PendingClaim[]
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day, e.g. 2026-12-18. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Weekly quests reset on Sunday evening: the week starts Sunday at this hour, local time. */
export const WEEK_RESET_HOUR = 18

/** The Sunday (YYYY-MM-DD) whose 18:00 started the week `d` is in. Built from local parts so DST can't shift it. */
export function weekKey(d: Date): string {
  const back = d.getDay() === 0 && d.getHours() < WEEK_RESET_HOUR ? 7 : d.getDay()
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back))
}

/** Milliseconds until the next local midnight (the daily reset). */
export const msUntilMidnight = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - d.getTime()

/** Milliseconds until the next reset of any kind: local midnight, or Sunday 18:00 when that comes first. */
export function msUntilNextReset(d: Date): number {
  const sunday = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + ((7 - d.getDay()) % 7),
    WEEK_RESET_HOUR,
  )
  if (sunday.getTime() <= d.getTime()) sunday.setDate(sunday.getDate() + 7)
  return Math.min(msUntilMidnight(d), sunday.getTime() - d.getTime())
}

/** "20 hrs 11 min left". Minutes round down; the reset is never shown as already past. */
export function timeLeftLabel(ms: number): string {
  const mins = Math.max(0, Math.floor(ms / 60_000))
  return `${Math.floor(mins / 60)} hrs ${mins % 60} min left`
}

export function emptyState(now: Date): QuestState {
  return {
    day: dayKey(now),
    done: [],
    claimed: [],
    week: weekKey(now),
    readDays: [],
    prayers: 0,
    fireNights: [],
    season: SEASON.id,
    seasonDays: [],
    pending: [],
  }
}

/** Applies the midnight, Sunday-evening and new-season resets. Returns the same object when nothing resets. */
export function rollover(s: QuestState, now: Date): QuestState {
  let next = s
  if (s.day !== dayKey(now)) next = { ...next, day: dayKey(now), done: [], claimed: [] }
  if (s.week !== weekKey(now))
    next = { ...next, week: weekKey(now), readDays: [], prayers: 0, fireNights: [] }
  if (s.season !== SEASON.id) next = { ...next, season: SEASON.id, seasonDays: [] }
  return next
}

/** Quests finished today (the Circle quest counts as the fifth). */
export const doneCount = (s: QuestState) => s.done.length

export type CrateStatus = 'locked' | 'ready' | 'claimed'

export function crateStatus(s: QuestState, tier: number): CrateStatus {
  if (s.claimed.includes(tier)) return 'claimed'
  return doneCount(s) >= CRATES[tier].need ? 'ready' : 'locked'
}

/** Crates that can be opened right now (drives the tab badge). */
export const claimableCrates = (s: QuestState) =>
  CRATES.filter((c) => crateStatus(s, c.tier) === 'ready').length

/** "2 more quests to open the next crate", or the all-claimed line at five. `last`: what the last one holds, if it has a name. */
export function harvestMessage(n: number, last?: string): string {
  if (n >= DAILY_TOTAL) return 'Every crate is yours today!'
  const left = (CRATES.find((c) => c.need > n)?.need ?? DAILY_TOTAL) - n
  if (last && n === DAILY_TOTAL - 1) return `1 more quest for the last crate: ${last}`
  return `${left} more ${left === 1 ? 'quest' : 'quests'} to open the next crate`
}

export function inSeason(d: Date) {
  return d >= SEASON.starts && d < SEASON.ends
}

export type Completion = { state: QuestState; completed: boolean }

/** Finishes a daily quest once; a repeat is a no-op (`completed: false`). */
export function completeQuest(s0: QuestState, id: DailyQuestId, now: Date): Completion {
  const s = rollover(s0, now)
  if (s.done.includes(id)) return { state: s, completed: false }
  let next: QuestState = { ...s, done: [...s.done, id] }
  if (id === 'circle-prayed') next = { ...next, prayers: next.prayers + 1 }
  if (inSeason(now) && !next.seasonDays.includes(next.day))
    next = { ...next, seasonDays: [...next.seasonDays, next.day] }
  return { state: next, completed: true }
}

/** Opens a crate. Null when it is locked or already open, so a double tap can never pay twice. */
export function claimCrate(
  s0: QuestState,
  tier: number,
  now: Date,
): { state: QuestState; seeds: number } | null {
  const s = rollover(s0, now)
  if (!CRATES[tier] || crateStatus(s, tier) !== 'ready') return null
  const claim: PendingClaim = { day: s.day, tier, done: doneCount(s) }
  return {
    state: { ...s, claimed: [...s.claimed, tier], pending: [...s.pending, claim] },
    seeds: CRATES[tier].seeds,
  }
}

/** Crates another phone opened today: opened here too, so none is offered twice. */
export function openedElsewhere(s: QuestState, day: string, tiers: readonly number[]): QuestState {
  const known = tiers.filter((t) => CRATES[t] && !s.claimed.includes(t))
  return day === s.day && known.length ? { ...s, claimed: [...s.claimed, ...known] } : s
}

/** The server paid (or already had) this claim. */
export const settleClaim = (s: QuestState, c: Pick<PendingClaim, 'day' | 'tier'>): QuestState => ({
  ...s,
  pending: s.pending.filter((p) => !(p.day === c.day && p.tier === c.tier)),
})

const addDay = (days: string[], day: string) => (days.includes(day) ? days : [...days, day])

/** A Bible chapter was read: counts toward "Read the Word 5 days", and Luke 2 finishes its daily quest. */
export function recordChapterRead(
  s0: QuestState,
  bookId: string,
  chapter: number,
  now: Date,
): Completion {
  const s = rollover(s0, now)
  const read: QuestState = { ...s, readDays: addDay(s.readDays, s.day) }
  if (bookId === 'LUK' && chapter === 2) return completeQuest(read, 'read-luke-2', now)
  return { state: read, completed: false }
}

export const recordFireNight = (s0: QuestState, now: Date): QuestState => {
  const s = rollover(s0, now)
  return { ...s, fireNights: addDay(s.fireNights, s.day) }
}

/** Weekly progress as a count. */
export function weeklyProgress(s: QuestState, id: WeeklyId): number {
  const n = id === 'read-word' ? s.readDays.length : id === 'pray' ? s.prayers : s.fireNights.length
  return Math.min(n, WEEKLY_QUESTS.find((w) => w.id === id)!.target)
}

/** Current stop = days walked this season (at least stop 1), and the time left. */
export function seasonProgress(s: QuestState, now: Date) {
  const stop = Math.min(SEASON.stops, Math.max(1, s.seasonDays.length))
  const mins = Math.max(0, Math.floor((SEASON.ends.getTime() - now.getTime()) / 60_000))
  return {
    stop,
    fraction: stop / SEASON.stops,
    daysLeft: Math.floor(mins / 1440),
    hoursLeft: Math.floor((mins % 1440) / 60),
  }
}

/** Reads saved JSON defensively: anything malformed falls back to a fresh day. */
export function parseState(raw: string | null, now: Date): QuestState {
  const fresh = emptyState(now)
  if (!raw) return fresh
  try {
    const p = JSON.parse(raw) as Partial<QuestState>
    const strings = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
    const ids = new Set<string>([...DAILY_QUESTS.map((q) => q.id), CIRCLE_QUEST.id])
    const tiers = (v: unknown) =>
      Array.isArray(v) ? v.filter((t): t is number => t === 0 || t === 1 || t === 2) : []
    return rollover(
      {
        day: typeof p.day === 'string' ? p.day : fresh.day,
        done: strings(p.done).filter((id): id is DailyQuestId => ids.has(id)),
        claimed: tiers(p.claimed),
        week: typeof p.week === 'string' ? p.week : fresh.week,
        readDays: strings(p.readDays),
        prayers: typeof p.prayers === 'number' ? p.prayers : 0,
        fireNights: strings(p.fireNights),
        season: typeof p.season === 'string' ? p.season : fresh.season,
        seasonDays: strings(p.seasonDays),
        pending: Array.isArray(p.pending)
          ? p.pending.filter(
              (c): c is PendingClaim =>
                !!c &&
                typeof c.day === 'string' &&
                (c.tier === 0 || c.tier === 1 || c.tier === 2) &&
                typeof c.done === 'number',
            )
          : [],
      },
      now,
    )
  } catch {
    return fresh
  }
}
