/**
 * What the quests and Today's goals are today, and the quests of this week: the rows the project owner scheduled
 * (docs/content.md), else an evergreen set: what this player has not had yet, and only then what they had longest ago. A day's row
 * counts for two days, or until the next one; what is done and paid starts over every midnight all the same (lib/quests.ts).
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

/** The word on the card of a day's lesson. */
export const LESSON_KINDS = [
  'Word',
  'Meet God',
  'Story',
  'Wisdom',
  'Prayer',
  'Practice',
  'Question',
] as const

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
  /** What the day's lesson is, on the card of its question. Null: a row from before kinds, or an evergreen day. */
  kind: string | null
  /** What Today's goals say instead of their own words. "Read" follows the circle's study. */
  goals: Partial<Record<'pray' | 'love', { title: string; tag: string }>>
}
type Row = Record<string, unknown>
/** By day, and by the Sunday a week begins on (YYYY-MM-DD). Only what is published. A day is read when it comes: that loads its chapter. */
export type Content = {
  daily: Record<string, Row>
  weekly: Record<string, WeeklyQuest[]>
  /** What this player had, by day. */
  had: Had
}
/** `PSA.23|sheep|JHN.3.16`: the chapter, the app's own question and the verse of a day; `|*` at the end of an evergreen one. */
export type Had = Record<string, string>
/** Rows as the server has them. */
export type ContentRows = { daily: unknown[]; weekly: unknown[] }

/**
 * What this version can play, told to the server: it keeps back a row with a step from after it. 1: the steps of 2027.
 * Raise it together with SQL `content_min_app` when a step type is added.
 */
export const PLAYS = 1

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

const psalms = (list: string): Passage[] =>
  list.split(' ').map((c) => ({ book: 'PSA', chapter: Number(c) }))
/** Short enough for a quest. More than 60, so that no chapter comes back within 60 days, however often one is needed. */
export const PASSAGES: readonly Passage[] = [
  LUKE_2,
  ...psalms('23 46 1 100 8 84'),
  ...psalms(
    '121 16 27 103 63 130 145 19 67 91 126 34 42 15 138 62 95 113 4 24 139 131 96 32 146 3',
  ),
  ...psalms(
    '29 65 98 133 5 30 111 57 116 20 90 127 61 97 11 40 148 125 13 92 117 48 128 86 33 122',
  ),
  ...psalms('134 93 25 112 143 150 36 99 124 66 147 28'),
]
/** The app's two questions and two verses. */
const ASKS: Record<string, Script | undefined> = { sheep: undefined, angel: ANGEL }
const LEARNS: Record<string, Script | undefined> = { 'PSA.23.1': undefined, 'JHN.3.16': JOHN_3_16 }
/** The four cards in another order each time. */
const ORDERS = [
  'read question verse gratitude',
  'question read gratitude verse',
  'verse gratitude read question',
  'gratitude verse question read',
  'read verse question gratitude',
  'question gratitude read verse',
  'verse read gratitude question',
]
const passageKey = (p: Passage) => `${p.book}.${p.chapter}`

const made = new Map<string, Daily>()
/** The same object for the same parts, for as long as the app runs: that is how `lastDay` sees a change. */
function evergreen(order: string, passage: Passage, ask: string, learn: string): Daily {
  const key = [order, passageKey(passage), ask, learn].join()
  const known = made.get(key)
  if (known) return known
  const [q1, q2] = [ASKS[ask], LEARNS[learn]]
  const daily: Daily = {
    quests: order.split(' ').map((kind) => ({
      ...DAILY[kind],
      ...(kind === 'read' && { title: `Read ${passageLabel(passage)}` }),
      ...(kind === 'verse' && q2 && { title: `Memorize ${refLabel(parseRef(learn)!)}` }),
    })),
    passage,
    scripts: {
      ...reading(passage, passageCards(passage).length),
      ...(q1 && { q1 }),
      ...(q2 && { q2 }),
    },
    kind: null,
    goals: {},
  }
  made.set(key, daily)
  return daily
}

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

/** Repeated in SQL `weekly_quests`: the server counts by it. */
export const EVERGREEN_WEEKS: readonly WeeklyQuest[][] = [
  [weekly('read-word', 5), weekly('pray', 3), weekly('circle-fire', 5)],
  [weekly('gratitude', 4), weekly('verse', 3), weekly('circle-fire', 4)],
  [weekly('read-word', 5), weekly('question', 4), weekly('pray', 5)],
  [weekly('verse', 4), weekly('pray', 3), weekly('circle-fire', 5)],
]
/** The first evergreen day, and the Sunday of the first week's. Before it there was only that one. */
export const EVERGREEN_FROM = '2026-12-27'
const daysSince = (day: string) =>
  Math.max(0, Math.round((Date.parse(day) - Date.parse(EVERGREEN_FROM)) / 86_400_000)) // both UTC midnight

/** A calendar day `n` later. In UTC, where every day has 24 hours. */
const addDays = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10)

const read = new WeakMap<Row, Daily | null>()
function scheduled(c: Content, day: string): Daily | null {
  const row = c.daily[day] ?? c.daily[addDays(day, -1)]
  if (!row) return null
  if (!read.has(row)) read.set(row, parseDaily(row))
  return read.get(row) ?? null
}

/** The first of `keys`, from the `turn`th on, that was not there before `day`; else the one that was there longest ago. */
function longestAgo(keys: string[], turn: number, had: Had, day: string, part: 0 | 1 | 2): string {
  const last: Record<string, string> = {}
  for (const [d, what] of Object.entries(had)) {
    const k = what.split('|')[part]
    if (d < day && !(last[k] > d)) last[k] = d
  }
  const at = turn % keys.length
  const inTurn = [...keys.slice(at), ...keys.slice(0, at)]
  return inTurn.reduce((a, b) => ((last[b] ?? '') < (last[a] ?? '') ? b : a))
}

/** The player's own set for two days. Calendar turns decide among what is new, so a new phone goes on where the old one was. */
function evergreenFor(had: Had, day: string): Daily {
  const turn = Math.floor(daysSince(day) / 2)
  const order = ORDERS[turn % ORDERS.length]
  const first = addDays(day, -(daysSince(day) % 2))
  // begun yesterday, or already today: it stays
  const on = [day, first].map((d) => had[d]?.split('|')).find((p) => p?.[3] === '*')
  const passages = PASSAGES.map(passageKey)
  if (on && passages.includes(on[0]) && Object.hasOwn(ASKS, on[1]) && Object.hasOwn(LEARNS, on[2]))
    return evergreen(order, PASSAGES[passages.indexOf(on[0])], on[1], on[2])
  return evergreen(
    order,
    PASSAGES[passages.indexOf(longestAgo(passages, turn, had, day, 0))],
    longestAgo(Object.keys(ASKS), turn, had, day, 1),
    longestAgo(Object.keys(LEARNS), turn, had, day, 2),
  )
}

/** The row of the day, else of the day before, else an evergreen set. The same object for as long as nothing changes. */
export const dailyFor = (c: Content, day: string): Daily =>
  scheduled(c, day) ?? evergreenFor(c.had, day)

/** More than a year: after that even a psalm is new again. */
const KEPT = 400
/** `c.had` with this day in it; the same object when it is there already. */
export function noteDay(c: Content, day: string): Had {
  const row = scheduled(c, day)
  const d = row ?? evergreenFor(c.had, day)
  const learn = d.scripts.q2?.steps.find((s) => s.type === 'cards' || s.type === 'fill')
  const verse =
    learn?.type === 'fill' ? learn.ref : learn?.type === 'cards' ? learn.cards[0] : 'PSA.23.1'
  const ask = row?.scripts.q1 ? '' : d.scripts.q1 ? 'angel' : 'sheep'
  const what = [passageKey(d.passage), ask, verse, ...(row ? [] : ['*'])].join('|')
  if (c.had[day] === what) return c.had
  const days = Object.entries({ ...c.had, [day]: what }).sort(([a], [b]) => (a < b ? -1 : 1))
  return Object.fromEntries(days.slice(-KEPT))
}

/** The saved record, or none. */
export const parseHad = (v: unknown): Had =>
  isObj(v)
    ? Object.fromEntries(
        Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string'),
      )
    : {}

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
  const kind = LESSON_KINDS.find((k) => k === r.kind) ?? null
  return { quests, passage, scripts, kind, goals }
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
export function parseContent(rows: unknown, had: Had = {}): Content {
  const c: Content = { daily: {}, weekly: {}, had }
  if (!isObj(rows)) return c
  const list = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : [])
  for (const r of list(rows.daily)) c.daily[String(r.day)] = r
  for (const r of list(rows.weekly)) {
    const w = parseWeekly(r)
    if (w) c.weekly[String(r.week)] = w
  }
  return c
}
