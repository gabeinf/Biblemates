/**
 * What the quests and Today's goals are today, and the quests of this week: the rows the project owner scheduled
 * (docs/content.md), else an evergreen set. A day's row counts for two days, or until the next one; what is done and paid
 * starts over every midnight all the same (lib/quests.ts).
 * Pure rules, no storage: lib/quest-store.ts keeps the rows on the device. The server refuses a bad row when it is saved
 * (supabase/migrations/20261228120000_content_two_days.sql); a row this version cannot read is skipped here all the same.
 */
import { getBook } from '../constants/books'
import { qc } from '../theme/quests'
import { BLANKS } from './onboarding-lesson'
import { LUKE_2, type DailyQuestId, type QuestIcon, type WeeklyId } from './quests'
import {
  bundledSource,
  passageCards,
  passageLabel,
  refLabel,
  parseRef,
  SESSION_FOR_GOAL,
  SESSION_FOR_QUEST,
  validateScript,
  type Passage,
  type Script,
  type SessionId,
} from './session-scripts'

type Face = { title: string; tile: string; icon: QuestIcon }
export type DailyQuest = Face & { id: DailyQuestId }
export type WeeklyQuest = Face & { id: WeeklyId; target: number }
export type Daily = {
  /** The four card quests, in card order (2 x 2). */
  quests: DailyQuest[]
  /** The chapter that finishes the read quest. */
  passage: Passage
  /** Sessions that differ from the bundled ones today. */
  scripts: Partial<Record<SessionId, Script>>
  /** What Today's goals say instead of their own words. "Read" follows the circle's study. */
  goals: Partial<Record<'pray' | 'love', { title: string; tag: string }>>
}
type Row = Record<string, unknown>
/** By day, and by the Sunday a week begins on (YYYY-MM-DD). Only what is published. A day is read when it comes: that loads its chapter. */
export type Content = {
  daily: Record<string, Row>
  weekly: Record<string, WeeklyQuest[]>
}
/** Rows as the server has them. */
export type ContentRows = { daily: unknown[]; weekly: unknown[] }

/** How far ahead rows are kept, for days without a connection. */
export const DAYS_AHEAD = 7

const DAILY: Record<string, DailyQuest> = {
  read: { id: 'read-luke-2', title: 'Read Luke 2', tile: qc.tileBook, icon: 'book' },
  question: {
    id: 'answer-question',
    title: 'Answer one question',
    tile: qc.tileAnswer,
    icon: 'spark',
  },
  verse: { id: 'memorize-verse', title: 'Memorize a verse', tile: qc.tileVerse, icon: 'spark' },
  gratitude: {
    id: 'practice-gratitude',
    title: 'Practice gratitude',
    tile: qc.tilePray,
    icon: 'pray',
  },
}
const WEEKLY: Record<WeeklyId, Omit<Face, 'title'> & { title: (n: number) => string }> = {
  'read-word': { title: (n) => `Read the Word ${n} days`, tile: qc.tileBook, icon: 'book' },
  pray: { title: (n) => `Pray ${n} times`, tile: qc.tilePray, icon: 'pray' },
  'circle-fire': {
    title: (n) => `Light the Circle fire ${n} nights`,
    tile: qc.gold,
    icon: 'flame',
  },
  gratitude: { title: (n) => `Practice gratitude ${days(n)}`, tile: qc.tilePray, icon: 'pray' },
  verse: { title: (n) => `Memorize a verse ${days(n)}`, tile: qc.tileVerse, icon: 'spark' },
  question: { title: (n) => `Answer one question ${days(n)}`, tile: qc.tileAnswer, icon: 'spark' },
}
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
const weekly = (id: WeeklyId, target: number, title = WEEKLY[id].title(target)): WeeklyQuest => ({
  ...WEEKLY[id],
  id,
  target,
  title,
})

// ---------------------------------------------------------------- evergreen: when nothing is scheduled

const [angel, sheep, memorize] = (['q0', 'q1', 'q2'] as const).map((id) => bundledSource.get(id)!)
/** The Luke 2 question, for a day that reads something else. */
const ANGEL: Script = { ...angel, quest: 'answer-question', done: [sheep.done[0], angel.done[1]] }
/** The first lesson's verse and its missing words, in the verse session. */
const JOHN_3_16: Script = {
  ...memorize,
  steps: memorize.steps.map((s) =>
    s.type === 'cards'
      ? { ...s, cards: ['JHN.3.16'] }
      : s.type === 'fill'
        ? {
            ...s,
            ref: 'JHN.3.16',
            blanks: BLANKS.map((b) => b.ok),
            bank: BLANKS.flatMap((b) => b.opts),
          }
        : { ...s, ref: 'JHN.3.16' },
  ),
}

const evergreen = (order: string, passage: Passage, q1?: Script, q2?: Script): Daily => ({
  quests: order.split(' ').map((kind) => ({
    ...DAILY[kind],
    ...(kind === 'read' && { title: `Read ${passageLabel(passage)}` }),
    ...(kind === 'verse' && q2 && { title: `Memorize ${refLabel(parseRef('JHN.3.16')!)}` }),
  })),
  passage,
  scripts: { ...reading(passage, 3), ...(q1 && { q1 }), ...(q2 && { q2 }) },
  goals: {},
})
const psalm = (chapter: number): Passage => ({ book: 'PSA', chapter })

/** The read session's steps, for any chapter but Luke 2, which has its own. `cards`: how many the chapter fills. */
function reading(p: Passage, cards: number): Daily['scripts'] {
  if (p.book === LUKE_2.book && p.chapter === LUKE_2.chapter) return {}
  const { goal: _goal, ...read } = bundledSource.get('read')!
  const [listen, ...rest] = read.steps
  return {
    q0: {
      ...read,
      from: 'quests',
      quest: 'read-luke-2',
      // it says "Three short pieces"
      steps: [cards === 3 ? listen : { ...listen, sub: undefined }, ...rest],
    },
  }
}

/** Seven sets of two days each, from what the app has: psalms of the Psalms plan, its two questions and its two verses. */
export const EVERGREEN_DAYS: readonly Daily[] = [
  evergreen('read question verse gratitude', LUKE_2),
  evergreen('question read gratitude verse', psalm(23), ANGEL, JOHN_3_16),
  evergreen('verse gratitude read question', psalm(46)),
  evergreen('gratitude verse question read', psalm(1), ANGEL, JOHN_3_16),
  evergreen('read verse question gratitude', psalm(100)),
  evergreen('question gratitude read verse', psalm(8), ANGEL, JOHN_3_16),
  evergreen('verse read gratitude question', psalm(84)),
]
/** Repeated in SQL `weekly_quests`: the server counts by it. */
export const EVERGREEN_WEEKS: readonly WeeklyQuest[][] = [
  [weekly('read-word', 5), weekly('pray', 3), weekly('circle-fire', 5)],
  [weekly('gratitude', 4), weekly('verse', 3), weekly('circle-fire', 4)],
  [weekly('read-word', 5), weekly('question', 4), weekly('pray', 5)],
  [weekly('verse', 4), weekly('pray', 3), weekly('circle-fire', 5)],
]
/** The first set's first day, and the Sunday of the first week's. Before it there was only that one. */
export const EVERGREEN_FROM = '2026-12-27'
const daysSince = (day: string) =>
  Math.max(0, Math.round((Date.parse(day) - Date.parse(EVERGREEN_FROM)) / 86_400_000)) // both UTC midnight

/** A calendar day `n` later. In UTC, where every day has 24 hours. */
const addDays = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10)

const read = new WeakMap<Row, Daily | null>()
/** The row of the day, else of the day before, else the evergreen set. The same object for as long as nothing changes. */
export function dailyFor(c: Content, day: string): Daily {
  const row = c.daily[day] ?? c.daily[addDays(day, -1)]
  if (row && !read.has(row)) read.set(row, parseDaily(row))
  return (
    (row && read.get(row)) || EVERGREEN_DAYS[Math.floor(daysSince(day) / 2) % EVERGREEN_DAYS.length]
  )
}

/** Whether the quests are other ones after midnight, rather than a day later. */
export function lastDay(c: Content, day: string): boolean {
  const next = addDays(day, 1)
  return !!c.daily[next] || dailyFor(c, next) !== dailyFor(c, day)
}

/** `team`: in a circle of two or more. Without one the fire becomes a quest for one, as in SQL `claim_weekly_quests`. */
export function weeklyFor(c: Content, week: string, team: boolean): WeeklyQuest[] {
  const quests =
    c.weekly[week] ?? EVERGREEN_WEEKS[Math.floor(daysSince(week) / 7) % EVERGREEN_WEEKS.length]
  if (team) return quests
  const solo = (['gratitude', 'verse', 'question'] as const).find(
    (id) => !quests.some((q) => q.id === id),
  )!
  return quests.map((q) => (q.id === 'circle-fire' ? weekly(solo, q.target) : q))
}

// ---------------------------------------------------------------- rows

const isObj = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v)
const has = <T extends object>(o: T, k: unknown): k is keyof T =>
  typeof k === 'string' && Object.hasOwn(o, k)

function parsePassage(v: unknown): Passage | null {
  if (v == null) return LUKE_2 // none: the read quest is Luke 2
  const [book, chapter, more] = String(v).split('.')
  const p = { book, chapter: Number(chapter) }
  try {
    getBook(book) // throws for an unknown one
    return more === undefined && passageCards(p).length ? p : null
  } catch {
    return null
  }
}

function parseDaily(r: Row): Daily | null {
  const passage = parsePassage(r.passage)
  if (!passage || !Array.isArray(r.quests)) return null
  const quests = r.quests.flatMap((q): DailyQuest[] =>
    isObj(q) && has(DAILY, q.kind) && typeof q.title === 'string'
      ? [{ ...DAILY[q.kind], title: q.title }]
      : [],
  )
  if (quests.length !== 4 || new Set(quests.map((q) => q.id)).size !== 4) return null
  const scripts = reading(passage, passageCards(passage).length)
  // One that cannot be played is left out alone: the app's own takes its place.
  const add = (id: SessionId, session: unknown, of: Pick<Script, 'from' | 'goal' | 'quest'>) => {
    if (!isObj(session)) return
    const script = { ...session, ...of }
    if (!validateScript(id, script).length) scripts[id] = script as unknown as Script
  }
  for (const s of Array.isArray(r.scripts) ? r.scripts : [])
    if (isObj(s) && has(DAILY, s.quest)) {
      const quest = DAILY[s.quest].id
      add(SESSION_FOR_QUEST[quest], s, { from: 'quests', quest, goal: undefined })
    }
  const goals: Daily['goals'] = {}
  for (const goal of ['pray', 'love'] as const) {
    const g = isObj(r.goals) ? r.goals[goal] : null
    if (!isObj(g) || typeof g.title !== 'string' || typeof g.tag !== 'string') continue
    goals[goal] = { title: g.title, tag: g.tag }
    add(SESSION_FOR_GOAL[goal], g.session, { from: 'today', goal, quest: undefined })
  }
  return { quests, passage, scripts, goals }
}

function parseWeekly(r: Row): WeeklyQuest[] | null {
  if (!Array.isArray(r.quests)) return null
  const quests = r.quests.flatMap((q): WeeklyQuest[] =>
    isObj(q) && has(WEEKLY, q.kind) && typeof q.title === 'string' && Number(q.target) >= 1
      ? [weekly(q.kind, Number(q.target), q.title)]
      : [],
  )
  return quests.length === 3 && new Set(quests.map((q) => q.id)).size === 3 ? quests : null
}

/** Rows from the server or the device. Anything unreadable is left out, so its day or week is an evergreen one. */
export function parseContent(rows: unknown): Content {
  const c: Content = { daily: {}, weekly: {} }
  if (!isObj(rows)) return c
  const list = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : [])
  for (const r of list(rows.daily)) c.daily[String(r.day)] = r
  for (const r of list(rows.weekly)) {
    const w = parseWeekly(r)
    if (w) c.weekly[String(r.week)] = w
  }
  return c
}
