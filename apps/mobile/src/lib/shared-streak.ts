/**
 * The one streak of the circle, as pure rules: what the server says (SQL supabase/migrations/20261225160000_shared_streak.sql
 * decides everything), which full-screen moment is due, and the words. The store is lib/moments.ts, the queue hooks/use-moments.ts.
 * Days are YYYY-MM-DD, so they compare as text.
 */
import { firstName } from './circle-fire'
import { circleNow, days, type CircleNow, type Person } from './circle-people'
import { streakTile } from './session-engine'
import { todayIso } from './study-day'

export const REPAIR_COINS = 300
export const NEW_WALK = 'A new walk starts with one step.'
export const VERSE = {
  text: 'They are new every morning: great is thy faithfulness.',
  ref: 'Lamentations 3:23',
}

/** The last day of each moment this player has had: first study, a completed day, a missed one, a friend's repair, a lost streak. */
export type Seen = Partial<Record<'first' | 'roll' | 'repair' | 'mended' | 'lost', string | null>>
export type StreakPerson = Required<Person>
export type StreakDay = 'complete' | 'repaired' | 'missed'
export type SharedStreak = {
  /** False: a player with no circle. */
  circle: boolean
  /** My date, as the server has it. */
  day: string
  n: number
  best: number
  in: number
  /** How many the day waits for, with whoever studied anyway. */
  of: number
  /** Everyone in the circle, me first. */
  people: StreakPerson[]
  /** Today is complete, and in `n`. */
  full: boolean
  days: Record<string, StreakDay>
  /** The last complete day in `n`. */
  last: string | null
  /** The missed day to mend first, whether I missed it, how many wait and the newest of them. */
  repair: { day: string; newest: string; count: number; you: boolean } | null
  /** The last repair in `n`, and who did it. */
  fixed: { day: string; me: boolean; name: string | null } | null
  /** The last missed day that ended a streak of 2 or more. */
  lost: string | null
  /** Gifted repairs held. */
  repairs: number
  coins: number
  seen: Seen
}

export type Moment = {
  k: 'first' | 'roll' | 'repair' | 'mended' | 'lost'
  s: SharedStreak
  /** Finished offline: shown with what is known, and it settles later without a second screen for the day. */
  guess?: boolean
}

const later = (a: string | null | undefined, b: string | null | undefined): a is string =>
  !!a && (!b || a > b)
export const mergeSeen = (a: Seen, b: Seen): Seen => ({
  first: later(a.first, b.first) ? a.first : b.first,
  roll: later(a.roll, b.roll) ? a.roll : b.roll,
  repair: later(a.repair, b.repair) ? a.repair : b.repair,
  mended: later(a.mended, b.mended) ? a.mended : b.mended,
  lost: later(a.lost, b.lost) ? a.lost : b.lost,
})

/** Am I in today, as far as the server knows? */
export const meIn = (s: SharedStreak, today = todayIso()) => s.day === today && !!s.people[0]?.in

/** The streak with me in today, before the server has heard of it: what is known, and my own flame. */
export function withMe(s: SharedStreak, today = todayIso()): SharedStreak {
  if (meIn(s, today)) return s
  const now =
    s.day === today
      ? s
      : { ...s, day: today, full: false, in: 0, people: s.people.map((p) => ({ ...p, in: false })) }
  // studying makes me count, also on the day I come back or came in
  const of = now.of + (now.people[0]?.counts === false ? 1 : 0)
  const full = now.in + 1 >= of
  return {
    ...now,
    in: now.in + 1,
    of,
    people: now.people.map((p, i) => (i ? p : { ...p, in: true, counts: true, rest: false })),
    full,
    n: full && !now.full && !now.repair ? now.n + 1 : now.n,
  }
}

/** My first study of the day has not had its screen yet. */
export const firstDue = (seen: Seen, today = todayIso()) => later(today, seen.first)

/** What is due on opening the app, one at a time: the roll-up, then a repair, or the end of its window. */
export function nextMoment(s: SharedStreak, seen: Seen): Moment | null {
  // "in place of the repair screen", and its number is the newest: no roll-up as well
  if (s.fixed && !s.fixed.me && !s.repair && later(s.fixed.day, seen.mended))
    return { k: 'mended', s }
  if (later(s.last, seen.roll)) return { k: 'roll', s }
  if (s.repair && later(s.repair.newest, seen.repair)) return { k: 'repair', s }
  if (later(s.lost, seen.lost)) return { k: 'lost', s }
  return null
}

/** What has been seen once this moment is on the screen. */
export function seenBy({ k, s, guess }: Moment): Seen {
  if (k === 'first') return { first: s.day, ...((s.full || guess) && { roll: s.day }) }
  if (k === 'roll') return { roll: s.last }
  if (k === 'repair') return { repair: s.repair?.newest }
  if (k === 'mended') return { mended: s.fixed?.day, roll: s.last }
  return { lost: s.lost }
}

// ---------------------------------------------------------------- words
/** The people of the day, me first. */
export const peopleNow = (s: SharedStreak): CircleNow =>
  circleNow(s.circle ? s.people : s.people.slice(0, 1), s.people[0]?.id ?? '')
const together = (s: SharedStreak) => (peopleNow(s).alone ? '' : ', together')
/** "Day 13, together." Alone: "Day 13." */
export const dayLine = (s: SharedStreak) => `Day ${s.n}${together(s)}.`
/** The day adds to the number on the screen: everyone is in, and no repair holds it back. */
export const rolls = (s: SharedStreak) => s.full && !s.repair
export function firstLines(s: SharedStreak): string[] {
  if (rolls(s)) return [dayLine(s)]
  const c = peopleNow(s)
  const now = c.alone ? 'You’re in.' : `You’re in. ${c.in} of ${c.of} so far.`
  if (s.repair) return [now, askLine(s)]
  return [
    now,
    c.alone ? `Day ${s.n + 1} is on its way.` : `Day ${s.n + 1} starts when everyone is in.`,
  ]
}
export const askLine = (s: SharedStreak) => `Your ${s.n} day streak needs a repair.`
/** Never who: only "you" or "someone". */
export function missedLine(s: SharedStreak, today = todayIso()) {
  const { day, you, count } = s.repair!
  const yesterday = new Date(`${today}T12:00:00`)
  yesterday.setDate(yesterday.getDate() - 1)
  const when =
    day === todayIso(yesterday)
      ? 'yesterday'
      : new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long' })
  const c = peopleNow(s)
  // everyone else rests by now: still not me, and still nobody's name
  const who = you || c.solo ? 'You' : c.alone ? 'A friend' : 'Someone in your circle'
  return `${who} missed ${when}.${count > 1 ? ` ${count} days were missed, and each needs its own repair.` : ''}`
}
export const mendedLine = (s: SharedStreak) => `Streak repaired. Still ${days(s.n)}${together(s)}.`
export const mender = (s: SharedStreak) => (s.fixed?.name ? firstName(s.fixed.name) : 'A friend')

/** The streak tile of a finished session. `legacy`: the personal streak of a server without the shared one. */
export function streakWords(s: SharedStreak | null | undefined, first: boolean, legacy: number) {
  if (s === null) return { title: streakTile(first), sub: days(legacy + (first ? 1 : 0)) }
  if (!s) return { title: 'You’re in', sub: 'for today' }
  const now = withMe(s),
    c = peopleNow(now)
  return c.alone
    ? { title: streakTile(first), sub: days(now.n) }
    : { title: 'You’re in', sub: `${c.in} of ${c.of} so far` }
}

/** The last seven days, today last. */
export function lastWeek(s: SharedStreak): { iso: string; label: string; state?: StreakDay }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${s.day}T12:00:00`)
    d.setDate(d.getDate() - 6 + i)
    const iso = todayIso(d)
    return {
      iso,
      label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
      state: iso === s.day && s.full ? 'complete' : s.days[iso],
    }
  })
}
