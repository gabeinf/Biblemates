/**
 * The Study tab's reading state, as pure rules (the device store in reading-store.ts saves and notifies).
 *
 * `base` is what the server last told us. `outbox` is what the user did since, not yet confirmed. What the screens show
 * is `viewOf(state)` = the outbox replayed over the base, so a tap shows at once, survives a relaunch and works offline.
 * A confirmed op moves into the base; a pull replaces the base and the unconfirmed ops are replayed on top again.
 * Every op is idempotent on the server (same day + chapter is one row), so a replay changes nothing.
 */
import { dayKey } from './quests'
import { getPlan, nextPlanDay, planDay, type Plan, type PlanPassage } from './plans'

export type LogEntry = {
  day: string
  book: string
  chapter: number
  plan?: string
  planDay?: number
}
export type PlanProgress = { active: boolean; startedOn: string; completed: number[] }
export type Base = {
  plans: Record<string, PlanProgress>
  /** Recent readings (the last two weeks): enough for today's state and the week strip. */
  log: LogEntry[]
  /** Chapters read, ever (one per day and chapter). */
  chapters: number
  /** `BOOK:chapter:verse` → highlight color. */
  highlights: Record<string, string>
  /** `BOOK:chapter:verse` → note text. */
  notes: Record<string, string>
  /** When each highlight was made and each note last changed, in ms, under the same keys. */
  hlAt: Record<string, number>
  noteAt: Record<string, number>
}

type OpBody =
  | { t: 'start'; plan: string; day: string }
  | { t: 'read'; day: string; book: string; chapter: number; plan?: string; planDay?: number }
  | { t: 'hl'; book: string; chapter: number; verse: number; color: string | null; at?: number }
  | { t: 'note'; book: string; chapter: number; verse: number; body: string; at?: number }
export type Op = OpBody & { id: string }

export type TextSize = 0 | 1 | 2
export type ReadingState = {
  base: Base
  outbox: Op[]
  /** Last opened `BOOK:chapter`, newest first. */ recent: string[]
  textSize: TextSize
  /** The server has answered at least once on this device: an empty `base` then really is empty. */
  known: boolean
}

export const emptyBase = (): Base => ({
  plans: {},
  log: [],
  chapters: 0,
  highlights: {},
  notes: {},
  hlAt: {},
  noteAt: {},
})
export const emptyReading = (): ReadingState => ({
  base: emptyBase(),
  outbox: [],
  recent: [],
  textSize: 1,
  known: false,
})

export const verseKey = (book: string, chapter: number, verse: number) =>
  `${book}:${chapter}:${verse}`
const sameReading = (e: LogEntry, day: string, book: string, chapter: number) =>
  e.day === day && e.book === book && e.chapter === chapter

export function applyOp(b: Base, op: Op): Base {
  switch (op.t) {
    case 'start': {
      const plans: Base['plans'] = {}
      for (const [id, p] of Object.entries(b.plans)) plans[id] = { ...p, active: false }
      const cur = b.plans[op.plan]
      plans[op.plan] = {
        active: true,
        startedOn: cur?.startedOn ?? op.day,
        completed: cur?.completed ?? [],
      }
      return { ...b, plans }
    }
    case 'read': {
      const had = b.log.some((e) => sameReading(e, op.day, op.book, op.chapter))
      // A chapter already read today can still become that day's plan day (read from the Bible, then opened from the plan).
      const log = had
        ? b.log.map((e) =>
            op.plan && !e.plan && sameReading(e, op.day, op.book, op.chapter)
              ? { ...e, plan: op.plan, planDay: op.planDay }
              : e,
          )
        : [
            ...b.log,
            { day: op.day, book: op.book, chapter: op.chapter, plan: op.plan, planDay: op.planDay },
          ]
      let plans = b.plans
      if (op.plan && op.planDay) {
        const cur = b.plans[op.plan]
        const completed = cur?.completed ?? []
        if (!completed.includes(op.planDay))
          plans = {
            ...b.plans,
            [op.plan]: {
              active: cur?.active ?? false,
              startedOn: cur?.startedOn ?? op.day,
              completed: [...completed, op.planDay].sort((x, y) => x - y),
            },
          }
      }
      return { ...b, log, plans, chapters: b.chapters + (had ? 0 : 1) }
    }
    case 'hl': {
      const highlights = { ...b.highlights }
      const hlAt = { ...b.hlAt }
      const k = verseKey(op.book, op.chapter, op.verse)
      if (op.color) {
        highlights[k] = op.color
        if (op.at) hlAt[k] = op.at
      } else {
        delete highlights[k]
        delete hlAt[k]
      }
      return { ...b, highlights, hlAt }
    }
    case 'note': {
      const notes = { ...b.notes }
      const noteAt = { ...b.noteAt }
      const k = verseKey(op.book, op.chapter, op.verse)
      if (op.body.trim()) {
        notes[k] = op.body
        if (op.at) noteAt[k] = op.at
      } else {
        delete notes[k]
        delete noteAt[k]
      }
      return { ...b, notes, noteAt }
    }
  }
}

/** What the screens show: the unconfirmed ops replayed over the server's data. */
export const viewOf = (s: ReadingState): Base => s.outbox.reduce(applyOp, s.base)

const withOp = (s: ReadingState, op: OpBody): ReadingState => ({
  ...s,
  outbox: [
    ...s.outbox,
    {
      ...op,
      id: `${Date.now().toString(36)}${s.outbox.length}${Math.random().toString(36).slice(2, 6)}`,
    } as Op,
  ],
})

export const settleOp = (s: ReadingState, id: string): ReadingState => {
  const op = s.outbox.find((o) => o.id === id)
  return op ? { ...s, base: applyOp(s.base, op), outbox: s.outbox.filter((o) => o.id !== id) } : s
}
export const dropOp = (s: ReadingState, id: string): ReadingState => ({
  ...s,
  outbox: s.outbox.filter((o) => o.id !== id),
})
/** A pull replaces the server's side; the user's unsent ops stay in the outbox and replay on top. */
export const mergeServer = (s: ReadingState, base: Base): ReadingState => ({
  ...s,
  base,
  known: true,
})

// ---- plans

export const activePlanId = (v: Base): string | null =>
  Object.entries(v.plans).find(([, p]) => p.active)?.[0] ?? null

export type TodaysReading = {
  plan: Plan
  /** 1-based plan day, or null when every day is done. */
  day: number | null
  passage: PlanPassage | null
  doneToday: boolean
}

/** The active plan's reading for today: the day finished today, else the next unfinished day. Null without an active plan. */
export function todaysReading(v: Base, now: Date): TodaysReading | null {
  const plan = getPlan(activePlanId(v))
  if (!plan) return null
  const today = dayKey(now)
  const done = v.log.find((e) => e.day === today && e.plan === plan.id && e.planDay)
  const day = done?.planDay ?? nextPlanDay(plan, v.plans[plan.id]?.completed ?? [])
  return { plan, day, passage: day ? (planDay(plan, day) ?? null) : null, doneToday: !!done }
}

export const startPlan = (s: ReadingState, planId: string, now: Date): ReadingState =>
  getPlan(planId) && activePlanId(viewOf(s)) !== planId
    ? withOp(s, { t: 'start', plan: planId, day: dayKey(now) })
    : s

// ---- reading

export type ReadResult = {
  state: ReadingState
  /** First read of this chapter today. */
  logged: boolean
  /** The plan day this reading finished, if any. */
  finished: { plan: Plan; day: number } | null
}

/**
 * The user finished reading a chapter. Finishes today's plan day when the chapter is that day's chapter (reading it
 * through the Bible counts the same as opening it from the plan); never finishes a plan day any other way.
 * A repeat the same day is a no-op.
 */
export function readChapter(s: ReadingState, book: string, chapter: number, now: Date): ReadResult {
  const v = viewOf(s)
  const day = dayKey(now)
  const t = todaysReading(v, now)
  const finishes =
    !!t && !t.doneToday && !!t.day && t.passage?.bookId === book && t.passage.chapter === chapter
  const logged = !v.log.some((e) => sameReading(e, day, book, chapter))
  if (!logged && !finishes) return { state: s, logged: false, finished: null }
  const state = withOp(
    s,
    finishes && t?.day
      ? { t: 'read', day, book, chapter, plan: t.plan.id, planDay: t.day }
      : { t: 'read', day, book, chapter },
  )
  return {
    state,
    logged,
    finished: finishes && t?.day ? { plan: t.plan, day: t.day } : null,
  }
}

/** Did the user already finish this chapter today? (The reader shows a check.) */
export const readToday = (v: Base, book: string, chapter: number, now: Date) =>
  v.log.some((e) => sameReading(e, dayKey(now), book, chapter))

/**
 * Is this chapter done for today? True once it was logged today, unless it can still finish
 * today's plan day (read from the Bible first, then opened from the plan).
 */
export function readingDone(v: Base, book: string, chapter: number, now: Date): boolean {
  if (!readToday(v, book, chapter, now)) return false
  const t = todaysReading(v, now)
  return !(t && !t.doneToday && t.passage?.bookId === book && t.passage.chapter === chapter)
}

// ---- week strip

export type WeekDay = { label: string; state: 'done' | 'today' | 'future' | 'none' }
const LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** Monday to Sunday of this week: a day is done when something was finished that day. */
export function weekStrip(v: Base, now: Date): { days: WeekDay[]; done: number } {
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - ((now.getDay() + 6) % 7),
  )
  const today = dayKey(now)
  const read = new Set(v.log.map((e) => e.day))
  let done = 0
  const days = LABELS.map((label, i): WeekDay => {
    const key = dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i))
    if (read.has(key)) {
      done++
      return { label, state: 'done' }
    }
    return { label, state: key === today ? 'today' : key > today ? 'future' : 'none' }
  })
  return { days, done }
}

/** Local days with at least one reading, as noon timestamps the streak helpers take. */
export const readStamps = (v: Base): string[] =>
  [...new Set(v.log.map((e) => e.day))].map((d) => `${d}T12:00:00`)

// ---- recent and text size

export const pushRecent = (s: ReadingState, book: string, chapter: number): ReadingState => {
  const k = `${book}:${chapter}`
  return s.recent[0] === k
    ? s
    : { ...s, recent: [k, ...s.recent.filter((r) => r !== k)].slice(0, 3) }
}
export const setTextSize = (s: ReadingState, textSize: TextSize): ReadingState =>
  s.textSize === textSize ? s : { ...s, textSize }

// ---- highlights and notes

export const setHighlight = (
  s: ReadingState,
  book: string,
  chapter: number,
  verse: number,
  color: string | null,
  at?: number,
): ReadingState => {
  const v = viewOf(s)
  const k = verseKey(book, chapter, verse)
  if ((v.highlights[k] ?? null) === color) return s
  // another color keeps the day it was made
  return withOp(s, { t: 'hl', book, chapter, verse, color, at: at ?? v.hlAt[k] ?? Date.now() })
}
export const setNote = (
  s: ReadingState,
  book: string,
  chapter: number,
  verse: number,
  body: string,
  at = Date.now(),
): ReadingState => withOp(s, { t: 'note', book, chapter, verse, body: body.trim(), at })

// ---- saved copy

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object'
const str = (x: unknown): x is string => typeof x === 'string'

/** Reads the saved JSON back. Anything unexpected falls back to an empty state: a bad save never breaks the screen. */
export function parseReading(raw: string | null): ReadingState {
  if (!raw) return emptyReading()
  try {
    const p: unknown = JSON.parse(raw)
    if (!isObj(p) || !isObj(p.base) || !Array.isArray(p.outbox)) return emptyReading()
    const b = p.base
    const base: Base = {
      plans: isObj(b.plans) ? (b.plans as Base['plans']) : {},
      log: Array.isArray(b.log)
        ? (b.log as LogEntry[]).filter(
            (e) => isObj(e) && str(e.day) && str(e.book) && Number.isInteger(e.chapter),
          )
        : [],
      chapters: Number.isInteger(b.chapters) ? (b.chapters as number) : 0,
      highlights: isObj(b.highlights) ? (b.highlights as Record<string, string>) : {},
      notes: isObj(b.notes) ? (b.notes as Record<string, string>) : {},
      hlAt: isObj(b.hlAt) ? (b.hlAt as Record<string, number>) : {},
      noteAt: isObj(b.noteAt) ? (b.noteAt as Record<string, number>) : {},
    }
    const outbox = (p.outbox as unknown[]).filter(
      (o): o is Op =>
        isObj(o) && str(o.id) && ['start', 'read', 'hl', 'note'].includes(o.t as string),
    )
    return {
      base,
      outbox,
      recent: Array.isArray(p.recent) ? (p.recent as unknown[]).filter(str).slice(0, 3) : [],
      textSize: p.textSize === 0 || p.textSize === 2 ? p.textSize : 1,
      // a copy saved before the flag existed is known if it holds anything
      known: p.known === true || Object.keys(base.plans).length > 0 || base.log.length > 0,
    }
  } catch {
    return emptyReading()
  }
}
