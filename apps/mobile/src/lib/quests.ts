/**
 * Quests: the pure rules (no storage, no React). Every function takes the clock as an argument so reset boundaries are
 * testable. State lives in lib/quest-store.ts; what the quests are on a day and in a week, in lib/content.ts.
 * Crate tiers mirror SQL `claim_quest_crate`; what everything gives is in lib/rewards.ts.
 */

import type { Passage } from './session-scripts'

export type DailyQuestId =
  'read-luke-2' | 'answer-question' | 'memorize-verse' | 'practice-gratitude' | 'circle-prayed'

export type QuestIcon = 'book' | 'spark' | 'pray' | 'flame'

/** The chapter of the read quest on a day that names no other. The quest kept its id from when it was always this one. */
export const LUKE_2: Passage = { book: 'LUK', chapter: 2 }

/** The Circle quest: another member with an open prayer request, and its first line. */
export type CircleQuest = { who: string; whoId: string; line: string }

export type WeeklyId = 'read-word' | 'pray' | 'circle-fire' | 'gratitude' | 'verse' | 'question'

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

/** A crate claim that has been opened on the device but not yet paid by the server. `done` is the quest count the server hears. */
export type PendingClaim = { day: string; tier: number; done: number }

export type QuestState = {
  /** Local day (YYYY-MM-DD) the daily fields belong to. */
  day: string
  done: DailyQuestId[]
  /** Crate tiers opened today. */
  claimed: number[]
  /** Crate tiers that were ready when the Circle quest came or went: they stay ready. */
  earned: number[]
  /** The Circle quest while there is one. Kept over midnight: the request is still open until the server says otherwise. */
  circle: CircleQuest | null
  /** In a circle of two or more. */
  team: boolean
  /** Start (Sunday) of the week the weekly fields belong to. */
  week: string
  readDays: string[]
  prayDays: string[]
  fireNights: string[]
  gratitudeDays: string[]
  verseDays: string[]
  questionDays: string[]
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

/** Where the days of each weekly quest are kept. */
const DAYS_OF = {
  'read-word': 'readDays',
  pray: 'prayDays',
  'circle-fire': 'fireNights',
  gratitude: 'gratitudeDays',
  verse: 'verseDays',
  question: 'questionDays',
} as const satisfies Record<WeeklyId, keyof QuestState>
const NO_DAYS = {
  readDays: [],
  prayDays: [],
  fireNights: [],
  gratitudeDays: [],
  verseDays: [],
  questionDays: [],
}

export function emptyState(now: Date): QuestState {
  return {
    day: dayKey(now),
    done: [],
    claimed: [],
    earned: [],
    circle: null,
    team: false,
    week: weekKey(now),
    ...NO_DAYS,
    season: SEASON.id,
    seasonDays: [],
    pending: [],
  }
}

/** Applies the midnight, Sunday-evening and new-season resets. Returns the same object when nothing resets. */
export function rollover(s: QuestState, now: Date): QuestState {
  let next = s
  if (s.day !== dayKey(now)) next = { ...next, day: dayKey(now), done: [], claimed: [], earned: [] }
  if (s.week !== weekKey(now)) next = { ...next, week: weekKey(now), ...NO_DAYS }
  if (s.season !== SEASON.id) next = { ...next, season: SEASON.id, seasonDays: [] }
  return next
}

/** Quests of today: the four cards, and the Circle quest while there is one. */
export const questTotal = (s: QuestState) => (s.circle ? 5 : 4)
export const doneCount = (s: QuestState) =>
  s.done.filter((id) => s.circle || id !== 'circle-prayed').length

/** Crates open at 2, 4 and 5 finished quests; at 2, 3 and 4 without a Circle quest. `fraction` is where one sits on the harvest bar. */
export const cratesOf = (s: QuestState) =>
  (s.circle ? [2, 4, 5] : [2, 3, 4]).map((need, tier) => ({
    tier,
    need,
    fraction: need / questTotal(s),
  }))

export type CrateStatus = 'locked' | 'ready' | 'claimed'

export function crateStatus(s: QuestState, tier: number): CrateStatus {
  if (s.claimed.includes(tier)) return 'claimed'
  return s.earned.includes(tier) || doneCount(s) >= cratesOf(s)[tier].need ? 'ready' : 'locked'
}

/** "2 more quests to open the next crate", or the closing line once none is locked. */
export function harvestMessage(s: QuestState): string {
  const next = cratesOf(s).find((c) => crateStatus(s, c.tier) === 'locked')
  if (!next) return 'Every crate is yours today!'
  const left = next.need - doneCount(s)
  return `${left} more ${left === 1 ? 'quest' : 'quests'} to open the next crate`
}

/** The circle as it is now. A crate that is ready stays so when the Circle quest comes or goes. */
export function setCircle(
  s0: QuestState,
  { team, circle }: Pick<QuestState, 'team' | 'circle'>,
  now: Date,
): QuestState {
  const s = rollover(s0, now)
  if (JSON.stringify([team, circle]) === JSON.stringify([s.team, s.circle])) return s
  const ready = cratesOf(s).flatMap((c) => (crateStatus(s, c.tier) === 'ready' ? [c.tier] : []))
  return { ...s, team, circle, earned: ready }
}

export function inSeason(d: Date) {
  return d >= SEASON.starts && d < SEASON.ends
}

export type Completion = { state: QuestState; completed: boolean }

const addDay = (days: string[], day: string) => (days.includes(day) ? days : [...days, day])

/** A day for a weekly quest. Once a day, however often. */
export function countDay(s0: QuestState, id: WeeklyId, now: Date): QuestState {
  const s = rollover(s0, now)
  const days = addDay(s[DAYS_OF[id]], s.day)
  return days === s[DAYS_OF[id]] ? s : { ...s, [DAYS_OF[id]]: days }
}

/** The weekly quest each daily one counts for. Reading counts by the chapter: recordChapterRead. */
const WEEKLY_OF: Partial<Record<DailyQuestId, WeeklyId>> = {
  'circle-prayed': 'pray',
  'practice-gratitude': 'gratitude',
  'memorize-verse': 'verse',
  'answer-question': 'question',
}

/** Finishes a daily quest once; a repeat is a no-op (`completed: false`). */
export function completeQuest(s0: QuestState, id: DailyQuestId, now: Date): Completion {
  const s = rollover(s0, now)
  if (s.done.includes(id)) return { state: s, completed: false }
  let next: QuestState = { ...s, done: [...s.done, id] }
  const week = WEEKLY_OF[id]
  if (week) next = countDay(next, week, now)
  if (inSeason(now) && !next.seasonDays.includes(next.day))
    next = { ...next, seasonDays: [...next.seasonDays, next.day] }
  return { state: next, completed: true }
}

/** Opens a crate. Null when it is locked or already open, so a double tap can never pay twice. */
export function claimCrate(s0: QuestState, tier: number, now: Date): QuestState | null {
  const s = rollover(s0, now)
  if (!cratesOf(s)[tier] || crateStatus(s, tier) !== 'ready') return null
  // At least what a server from before 20261227130000 asks for, which would turn the crate away for good.
  const claim: PendingClaim = { day: s.day, tier, done: Math.max(s.done.length, [2, 4, 5][tier]) }
  return { ...s, claimed: [...s.claimed, tier], pending: [...s.pending, claim] }
}

/** Crates another phone opened today: opened here too, so none is offered twice. */
export function openedElsewhere(s: QuestState, day: string, tiers: readonly number[]): QuestState {
  const known = tiers.filter((t) => cratesOf(s)[t] && !s.claimed.includes(t))
  return day === s.day && known.length ? { ...s, claimed: [...s.claimed, ...known] } : s
}

/** The server paid (or already had) this claim. */
export const settleClaim = (s: QuestState, c: Pick<PendingClaim, 'day' | 'tier'>): QuestState => ({
  ...s,
  pending: s.pending.filter((p) => !(p.day === c.day && p.tier === c.tier)),
})

/** A Bible chapter was read: counts toward "Read the Word", and today's (`quest`) finishes the read quest. */
export function recordChapterRead(
  s0: QuestState,
  bookId: string,
  chapter: number,
  now: Date,
  quest = LUKE_2,
): Completion {
  const read = countDay(s0, 'read-word', now)
  if (bookId === quest.book && chapter === quest.chapter)
    return completeQuest(read, 'read-luke-2', now)
  return { state: read, completed: false }
}

/** Days done this week for a weekly quest, up to its target. */
export const weeklyProgress = (s: QuestState, q: { id: WeeklyId; target: number }) =>
  Math.min(s[DAYS_OF[q.id]].length, q.target)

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
    const ids = new Set<string>(['read-luke-2', ...Object.keys(WEEKLY_OF)])
    const c = p.circle
    const tiers = (v: unknown) =>
      Array.isArray(v) ? v.filter((t): t is number => t === 0 || t === 1 || t === 2) : []
    return rollover(
      {
        day: typeof p.day === 'string' ? p.day : fresh.day,
        done: strings(p.done).filter((id): id is DailyQuestId => ids.has(id)),
        claimed: tiers(p.claimed),
        earned: tiers(p.earned),
        circle:
          c && [c.who, c.whoId, c.line].every((v) => typeof v === 'string')
            ? { who: c.who, whoId: c.whoId, line: c.line }
            : null,
        team: p.team === true,
        week: typeof p.week === 'string' ? p.week : fresh.week,
        readDays: strings(p.readDays),
        prayDays: strings(p.prayDays),
        fireNights: strings(p.fireNights),
        gratitudeDays: strings(p.gratitudeDays),
        verseDays: strings(p.verseDays),
        questionDays: strings(p.questionDays),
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
