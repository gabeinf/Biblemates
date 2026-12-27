/**
 * Today: definitions and the pure rules (no storage, no React), from docs/today-reference/SPEC.md.
 * Every function takes the clock as an argument so day boundaries are testable. State lives in lib/today-store.ts.
 */
import { getBook } from '../constants/books'
import { tc } from '../theme/today'
import type { Daily } from './content'
import { dayKey } from './quests'
import type { SheepMood } from './rive-contract'

export const GOAL_KEYS = ['read', 'pray', 'love'] as const
export type GoalKey = (typeof GOAL_KEYS)[number]
export type GoalIcon = 'book' | 'pray' | 'heart'

export type Goal = { key: GoalKey; title: string; tag: string; icon: GoalIcon; edge: string }

/** The part of a study day Today needs. */
export type ReadingDay = { book_id: string; chapter: number; read_minutes: number }

/** Left-edge tab colors, one per goal slot. */
const EDGE: Record<GoalKey, string> = { read: tc.edgeRead, pray: tc.edgePray, love: tc.edgeLove }

/**
 * Today's goals (1 to 3), in card order. "Read" comes from the circle's study day; without one (no circle, or the
 * study is over) it is left out and the two self-reported goals remain. Pray and love are always offered, in the
 * words of the schedule (`words`) when it has some.
 */
export function goalsFor(
  reading: ReadingDay | null | undefined,
  words: Daily['goals'] = {},
): Goal[] {
  const goals: Goal[] = []
  if (reading) {
    let name: string | null = null
    try {
      name = getBook(reading.book_id).name
    } catch {
      // an unknown book id: skip the read goal rather than show a broken title
    }
    if (name)
      goals.push({
        key: 'read',
        title: `Read ${name === 'Psalms' ? 'Psalm' : name} ${reading.chapter}`,
        tag: `Morning · ${reading.read_minutes} min`,
        icon: 'book',
        edge: EDGE.read,
      })
  }
  goals.push(
    {
      key: 'pray',
      title: 'Pray for a friend',
      tag: 'Midday · 1 min',
      icon: 'pray',
      edge: EDGE.pray,
      ...words.pray,
    },
    {
      key: 'love',
      title: 'Show love to someone',
      tag: 'Evening · anything counts',
      icon: 'heart',
      edge: EDGE.love,
      ...words.love,
    },
  )
  return goals
}

/** The path position 0..3 for `done` of `total` goals. The lab has three goals; with fewer, finishing all reaches the end. */
export const stepFor = (done: number, total: number) =>
  total <= 0 ? 0 : done >= total ? 3 : Math.floor((3 * done) / total)

export const PATH = [
  { t: 0, period: 'Good morning', message: 'Read, pray, love. Three small steps today.' },
  { t: 0.2, period: 'Midday', message: 'Morning Word is in. He goes ahead of you.' },
  { t: 0.5, period: 'Afternoon', message: 'Halfway. The sun is high and you are not alone.' },
  {
    t: 0.8,
    period: 'Evening rest',
    message: 'You reached the evening. A star is waiting for you.',
  },
] as const

/** Position of the three stops on the arc (sunrise, sun, moon) and of the end node. */
export const STOP_T = [0.2, 0.5, 0.8] as const
export const END_T = 1

export function goalsLeftCopy(total: number, done: number) {
  const left = total - done
  return left <= 0
    ? 'All done for today!'
    : `${left} ${left === 1 ? 'goal' : 'goals'} left for today!`
}

/** Heart weather, in strip order. `mood` is the sheep's reaction. Messages replace the path message until the next goal change. */
export const WEATHER = [
  { name: 'Sunny', message: 'Glad to walk with you in the sun, baa!', mood: 'happy' },
  { name: 'Partly cloudy', message: 'A little cloud never hid the sun for long.', mood: 'idle' },
  { name: 'Cloudy', message: 'Clouds pass. He stays.', mood: 'thinking' },
  { name: 'Rainy', message: 'Even in the rain, he restores my soul.', mood: 'encouraging' },
  {
    name: 'Stormy',
    message: 'I am right here. You are not alone in the valley.',
    mood: 'encouraging',
  },
] as const satisfies readonly { name: string; message: string; mood: SheepMood }[]

export type MoodStep = { mood: SheepMood; ms: number }

/** Sheep reaction to finishing a goal: jump, then (after 2.3 s) encouraging at 2 of 3 or happy, then idle. The third celebrates. */
export function goalMoodPlay(step: number): readonly MoodStep[] {
  if (step >= 3) return [{ mood: 'celebrate', ms: 2400 }]
  return [
    { mood: 'jump', ms: 2300 },
    { mood: step === 2 ? 'encouraging' : 'happy', ms: 2000 },
  ]
}

export const weatherMoodPlay = (k: number): readonly MoodStep[] => [
  { mood: WEATHER[k]?.mood ?? 'idle', ms: 2600 },
]

// ---------------------------------------------------------------- arc geometry (card-relative px, 275 x 104 card)

export const ARC = { p0: [22, 20], p1: [137.5, 58], p2: [253, 20], top: 24 } as const
export const arcPoint = (t: number): [number, number] => {
  const u = 1 - t
  return [
    u * u * ARC.p0[0] + 2 * u * t * ARC.p1[0] + t * t * ARC.p2[0],
    u * u * ARC.p0[1] + 2 * u * t * ARC.p1[1] + t * t * ARC.p2[1],
  ]
}

/**
 * Length along the arc at each `t` in ARC_T. A Bezier's `t` is not its length, so the progress dash looks its length up
 * here to end exactly under the marker (which sits at `arcPoint(t)`).
 */
export const ARC_T = Array.from({ length: 201 }, (_, i) => i / 200)
export const ARC_LENGTHS = (() => {
  let len = 0
  let [px, py] = arcPoint(0)
  return ARC_T.map((t) => {
    const [x, y] = arcPoint(t)
    len += Math.hypot(x - px, y - py)
    ;[px, py] = [x, y]
    return len
  })
})()
export const ARC_LENGTH = ARC_LENGTHS[ARC_LENGTHS.length - 1]!

// ---------------------------------------------------------------- per-day state

/** One goal completion that still has to reach the server. `day` is the local day it was finished, not today's. */
export type PendingGoal = { day: string; key: GoalKey }
export type PendingWeather = { day: string; weather: number }

export type TodayState = {
  day: string
  done: GoalKey[]
  weather: number | null
  /** The goal that the Bible reader finishes: today's study reading. */
  readTarget: { book_id: string; chapter: number } | null
  pending: PendingGoal[]
  pendingWeather: PendingWeather | null
}

export const emptyToday = (now: Date): TodayState => ({
  day: dayKey(now),
  done: [],
  weather: null,
  readTarget: null,
  pending: [],
  pendingWeather: null,
})

/** New local day: yesterday's done goals, weather and read target clear. Unsynced items keep their own day and still reach the server. */
export function rolloverToday(s: TodayState, now: Date): TodayState {
  return s.day === dayKey(now)
    ? s
    : { ...s, day: dayKey(now), done: [], weather: null, readTarget: null }
}

/** Finishes a goal. One-way: a second call changes nothing. `completed` is true only the first time that day. */
export function completeGoal(s: TodayState, key: GoalKey, now: Date) {
  const cur = rolloverToday(s, now)
  if (cur.done.includes(key)) return { state: cur, completed: false }
  return {
    state: { ...cur, done: [...cur.done, key], pending: [...cur.pending, { day: cur.day, key }] },
    completed: true,
  }
}

/**
 * Checks a goal off on this device only: nothing is queued for the server, so it gives nothing. Used for the first goal
 * the onboarding lesson already earned (sign-up gives its seed). One-way and idempotent.
 */
export function markDone(s: TodayState, key: GoalKey, now: Date): TodayState {
  const cur = rolloverToday(s, now)
  return cur.done.includes(key) ? cur : { ...cur, done: [...cur.done, key] }
}

/** The server has the completion (or refuses it for good): stop retrying. */
export const settleGoal = (s: TodayState, g: PendingGoal): TodayState => ({
  ...s,
  pending: s.pending.filter((p) => !(p.day === g.day && p.key === g.key)),
})

/** The server refused the completion for good: undo the optimistic check (only while it is still today's). */
export const rollbackGoal = (s: TodayState, g: PendingGoal): TodayState => {
  const next = settleGoal(s, g)
  return next.day === g.day ? { ...next, done: next.done.filter((k) => k !== g.key) } : next
}

export function chooseWeather(s: TodayState, weather: number, now: Date): TodayState {
  const cur = rolloverToday(s, now)
  if (!Number.isInteger(weather) || weather < 0 || weather >= WEATHER.length) return cur
  return { ...cur, weather, pendingWeather: { day: cur.day, weather } }
}

export const settleWeather = (s: TodayState, w: PendingWeather): TodayState =>
  s.pendingWeather?.day === w.day && s.pendingWeather.weather === w.weather
    ? { ...s, pendingWeather: null }
    : s

/** Server rows for today win for the weather unless the user picked one that has not been sent; done goals are unioned. */
export function mergeServer(
  s: TodayState,
  server: { day: string; done: readonly string[]; weather: number | null },
): TodayState {
  if (server.day !== s.day) return s
  const known = GOAL_KEYS.filter((k) => server.done.includes(k) && !s.done.includes(k))
  const weather = s.pendingWeather ? s.weather : (server.weather ?? s.weather)
  if (!known.length && weather === s.weather) return s
  return { ...s, done: [...s.done, ...known], weather }
}

/** A chapter was read: finish the read goal if it is today's reading. */
export const readCompletes = (s: TodayState, bookId: string, chapter: number) =>
  s.readTarget?.book_id === bookId && s.readTarget.chapter === chapter

export function parseToday(raw: string | null, now: Date): TodayState {
  const fresh = emptyToday(now)
  if (!raw) return fresh
  try {
    const p = JSON.parse(raw) as Partial<TodayState>
    const key = (v: unknown): v is GoalKey => GOAL_KEYS.includes(v as GoalKey)
    const str = (v: unknown): v is string => typeof v === 'string'
    const w = (v: unknown) =>
      Number.isInteger(v) && (v as number) >= 0 && (v as number) < WEATHER.length
        ? (v as number)
        : null
    const pw = p.pendingWeather
    return rolloverToday(
      {
        day: str(p.day) ? p.day : fresh.day,
        done: Array.isArray(p.done) ? p.done.filter(key) : [],
        weather: w(p.weather),
        readTarget:
          p.readTarget && str(p.readTarget.book_id) && Number.isInteger(p.readTarget.chapter)
            ? { book_id: p.readTarget.book_id, chapter: p.readTarget.chapter }
            : null,
        pending: Array.isArray(p.pending)
          ? p.pending.filter((g): g is PendingGoal => !!g && str(g.day) && key(g.key))
          : [],
        pendingWeather:
          pw && str(pw.day) && w(pw.weather) !== null ? { day: pw.day, weather: pw.weather } : null,
      },
      now,
    )
  } catch {
    return fresh
  }
}
