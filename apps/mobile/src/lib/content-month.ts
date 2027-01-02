/**
 * A month of content written as one JSON file (docs/content.md): every problem in words, and the SQL that saves it.
 * Used by scripts/content.ts (`pnpm content:check`, `pnpm content:sql`), never by the app. Pure: the script hands in the files.
 */
import {
  MAX_STEPS,
  parseRef,
  passageCards,
  passageLabel,
  refExists,
  refVerses,
  validateScript,
} from './session-scripts'

/** Repeated in SQL (20270102140000_lessons.sql) and lib/content.ts: this file is also run without the app's theme. */
export const LESSON_KINDS = [
  'Word',
  'Meet God',
  'Story',
  'Wisdom',
  'Prayer',
  'Practice',
  'Question',
] as const

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : [])
const str = (v: unknown) => (typeof v === 'string' ? v : '')

// ---------------------------------------------------------------- lengths and fields

/** The most characters of each text, of a list: of each entry. 0: not a text, checked elsewhere. A field that is not here is a typo. */
const BASE = { type: 0, title: 60, sub: 90, say: 80, mood: 0 }
export const STEP_FIELDS: Record<string, Record<string, number>> = {
  cards: { cards: 0, big: 0 },
  pick: { key: 20, opts: 60, ok: 0, yes: 80, no: 80, why: 160, sayWhy: 0 },
  multi: { key: 20, n: 0, opts: 28 },
  hold: { label: 16, go: 16 },
  fill: { ref: 0, blanks: 0, bank: 16 },
  confirm: { body: 160, ref: 0, note: 80, go: 16, later: 24 },
  story: { pages: 240 },
  letter: { lines: 140 },
  still: { ref: 0, seconds: 0 },
  order: { items: 60, yes: 80 },
  match: { pairs: 32, yes: 80 },
  truth: { text: 120, ok: 0, yes: 80, no: 80, why: 160, ref: 0 },
  scale: {},
  do: { body: 120, note: 80 },
  write: { key: 20, starters: 32, fields: 0, kind: 0, ref: 0, private: 0 },
}
const STILL_MAX = 200 // characters of Scripture that can be read under the ring

const texts = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : isObj(v) ? texts(v.label) : []

/** Unknown fields, missing or empty texts of `need`, and texts that are too long. */
function fields(o: Obj, max: Record<string, number>, need: string[], bad: (m: string) => void) {
  for (const k of need) if (o[k] === undefined || o[k] === '') bad(`${k} is missing`)
  for (const [k, v] of Object.entries(o)) {
    if (!Object.hasOwn(max, k)) bad(`unknown field "${k}"`)
    else if (max[k] && !texts(v).length) bad(`${k} must be text`)
    else if (max[k])
      for (const t of texts(v)) {
        if (!t.trim()) bad(`${k} has an empty text`)
        if (t.length > max[k]) bad(`${k} has ${t.length} characters, ${max[k]} at most: "${t}"`)
      }
  }
}

function checkSession(s: Obj, at: string, as: Obj, errs: string[]) {
  const bad = (m: string) => errs.push(`${at}: ${m}`)
  fields(s, { quest: 0, color: 0, bg: 0, done: 80, steps: 0 }, [], bad)
  if (texts(s.done)[0]?.length > 32) bad('the first text of done has 32 characters at most')
  errs.push(...validateScript(at, { ...s, goal: undefined, quest: undefined, ...as }))
  list(s.steps).forEach((step, i) => {
    const extra = Object.hasOwn(STEP_FIELDS, str(step.type)) ? STEP_FIELDS[str(step.type)] : null
    if (!extra) return // validateScript says so
    fields(step, { ...BASE, ...extra }, [], (m) => bad(`step ${i + 1}: ${m}`))
    if (step.type === 'still' && refExists(step.ref)) {
      const n = refVerses(parseRef(str(step.ref))!)
        .map((v) => v.text)
        .join(' ').length
      if (n > STILL_MAX) bad(`step ${i + 1}: ${n} characters of Scripture, ${STILL_MAX} at most`)
    }
  })
}

// ---------------------------------------------------------------- dates

const DAY = /^\d{4}-\d\d-\d\d$/
const isDay = (v: unknown): v is string =>
  DAY.test(str(v)) && !Number.isNaN(Date.parse(str(v))) && addDays(str(v), 0) === v
/** In UTC, where every day has 24 hours. */
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10)
const weekday = (day: string) => new Date(day).getUTCDay()

/** The days a file is for: the whole month, or from `from` on. */
function span(m: Obj): string[] {
  const first = `${str(m.month)}-01`
  if (!isDay(first)) return []
  const from = m.from === undefined ? first : str(m.from)
  const out: string[] = []
  for (let d = first; d.startsWith(str(m.month)); d = addDays(d, 1)) if (d >= from) out.push(d)
  return out
}

// ---------------------------------------------------------------- nothing twice

/** One thing that may be there only once. The same `slot` may use it again: a verse is read, then learned, on one day. */
export type Use = { what: string; key: string; at: string; slot: string }
const plain = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
/** Words that may be on a card every day. */
const EVERYDAY = ['practice gratitude', 'memorize a verse']
/** A letter may begin "Dear God," each time. */
const LETTER_LINE = 20

function sessionUses(s: unknown, at: string, day: string): Use[] {
  const out: Use[] = []
  list(isObj(s) ? s.steps : null).forEach((step, i) => {
    const here = `${at}, step ${i + 1}`
    const add = (what: string, t: unknown) =>
      str(t) && out.push({ what, key: plain(str(t)), at: here, slot: here })
    for (const ref of [...(Array.isArray(step.cards) ? step.cards : []), step.ref]) {
      const r = parseRef(str(ref))
      if (!r) continue
      for (let v = r.from; v <= Math.min(r.to, r.from + 200); v++)
        out.push({ what: 'verse', key: `${r.book}.${r.chapter}.${v}`, at: here, slot: day })
    }
    if (step.type === 'write' || step.type === 'multi') add('question', step.title)
    if (step.type === 'pick' && Array.isArray(step.opts)) add('question', step.title)
    if (step.type === 'truth') add('question', step.text)
    if (step.type === 'do') add('act', step.body)
    if (step.type === 'story') texts(step.pages).forEach((t) => add('story page', t))
    if (step.type === 'letter')
      texts(step.lines).forEach((t) => t.length >= LETTER_LINE && add('letter line', t))
  })
  return out
}

/** Everything in a month that no other day, study or month may have again. Takes half-written files as they are. */
export function usesOf(raw: unknown): Use[] {
  const m = isObj(raw) ? raw : {}
  const out: Use[] = []
  const add = (what: string, key: unknown, at: string) =>
    str(key) && out.push({ what, key: str(key), at, slot: at })
  for (const d of list(m.days)) {
    const day = str(d.day)
    add('passage', d.passage, day)
    for (const q of list(d.quests))
      if (!EVERYDAY.includes(plain(str(q.title))))
        add('title', plain(str(q.title)), `${day}, quest ${str(q.kind)}`)
    for (const s of list(d.scripts))
      out.push(...sessionUses(s, `${day}, session ${str(s.quest)}`, day))
    for (const k of ['pray', 'love']) {
      const g = isObj(d.goals) ? d.goals[k] : null
      if (!isObj(g)) continue
      add('title', plain(str(g.title)), `${day}, goal ${k}`)
      out.push(...sessionUses(g.session, `${day}, session of ${k}`, day))
    }
  }
  for (const s of list(m.studies)) {
    const at = `study ${str(s.slug)}`
    add('study', s.slug, at)
    add('title', plain(str(s.title)), at)
    list(s.days).forEach((d, i) => {
      add('title', plain(str(d.title)), `${at}, day ${i + 1}`)
      add('question', plain(str(d.question)), `${at}, day ${i + 1}`)
      add('study reading', d.passage, `${at}, day ${i + 1}`)
    })
  }
  for (const p of list(m.plans)) {
    add('plan', p.id, `plan ${str(p.id)}`)
    add('title', plain(str(p.title)), `plan ${str(p.id)}`)
  }
  if (isObj(m.season)) {
    add('season', m.season.id, 'season')
    add('title', plain(str(m.season.title)), 'season')
  }
  return out
}

function twice(mine: Use[], before: Use[]): string[] {
  const old = new Map(before.map((u) => [`${u.what}:${u.key}`, u]))
  const seen = new Map<string, Use>()
  const errs = new Set<string>()
  for (const u of mine) {
    const k = `${u.what}:${u.key}`
    const o = old.get(k) ?? seen.get(k)
    if (!o) seen.set(k, u)
    else if (old.has(k) || o.slot !== u.slot)
      errs.add(`${u.at}: ${u.what} "${u.key}" is in ${o.at} already`)
  }
  return [...errs]
}

// ---------------------------------------------------------------- the whole file

const QUESTS = ['read', 'question', 'verse', 'gratitude']
const WEEKLY = ['read-word', 'pray', 'circle-fire', 'gratitude', 'verse', 'question']
const PLAN_ICONS = ['spark', 'book', 'pray', 'heart']

/** "PSA.23" or "PSA.23.1-6", as the columns of a study day and a plan day. */
function reading(v: unknown) {
  const p = str(v)
  const [book_id, chapter, verses] = p.split('.')
  if (!refExists(verses ? p : `${p}.1`)) return null
  const r = verses ? parseRef(p) : null
  return {
    book_id,
    chapter: Number(chapter),
    verse_start: r?.from ?? null,
    verse_end: r?.to ?? null,
  }
}

const int = (v: unknown, min: number, max: number) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max

function checkDay(d: Obj, errs: string[]) {
  const at = str(d.day) || 'a day without "day"'
  const bad = (m: string) => errs.push(`${at}: ${m}`)
  const known = { day: 0, kind: 0, theme: 24, passage: 0, quests: 0, scripts: 0, goals: 0 }
  fields(d, known, ['theme', 'passage', 'quests', 'scripts'], bad)
  if (!LESSON_KINDS.includes(d.kind as never)) bad(`kind must be one of ${LESSON_KINDS.join(', ')}`)
  const quests = list(d.quests)
  if (
    quests.length !== 4 ||
    quests
      .map((q) => q.kind)
      .sort()
      .join() !== [...QUESTS].sort().join()
  )
    bad(`quests must be ${QUESTS.join(', ')}, each once`)
  for (const q of quests)
    fields(q, { kind: 0, title: 36 }, ['title'], (m) => bad(`quest ${str(q.kind)}: ${m}`))
  const passage = reading(d.passage)
  if (!passage || passage.verse_start) bad('passage must be a chapter that exists, like PSA.23')
  else {
    const p = { book: passage.book_id, chapter: passage.chapter }
    const title = `Read ${passageLabel(p)}`
    if (passageCards(p).length > 15) bad(`passage: ${passageLabel(p)} is too long for one sitting`)
    if (str(quests.find((q) => q.kind === 'read')?.title) !== title)
      bad(`quest read: its title must be "${title}"`)
  }
  const scripts = list(d.scripts)
  const of = scripts.map((s) => str(s.quest))
  if (new Set(of).size !== of.length || of.some((q) => !QUESTS.includes(q)))
    bad(`scripts: one session at most for each of ${QUESTS.join(', ')}`)
  // without its own, the app would play one it has: the same every time
  for (const q of ['question', 'verse'])
    if (!of.includes(q)) bad(`scripts: the session for "${q}" is missing`)
  for (const s of scripts)
    checkSession(s, `${at}, session ${str(s.quest)}`, { from: 'quests', quest: 'x' }, errs)
  if (d.kind === 'Meet God') {
    const types = list(scripts.find((s) => s.quest === 'question')?.steps).map((s) => s.type)
    const quiet = types.findIndex((t) => t === 'letter' || t === 'still')
    if (quiet < 0 || types.lastIndexOf('write') < quiet)
      bad('Meet God: its "question" session needs a letter or still, and a write after it')
  }
  if (d.goals != null && !isObj(d.goals)) bad('goals must be an object with pray and love')
  for (const [k, g] of Object.entries(isObj(d.goals) ? d.goals : {})) {
    if ((k !== 'pray' && k !== 'love') || !isObj(g)) {
      bad(`goals: only pray and love, not "${k}"`)
      continue
    }
    fields(g, { title: 36, tag: 28, session: 0 }, ['title', 'tag'], (m) => bad(`goal ${k}: ${m}`))
    if (g.session === undefined) continue
    if (!isObj(g.session)) bad(`goal ${k}: session must be an object`)
    else if ('quest' in g.session) bad(`goal ${k}: its session has no "quest"`)
    else checkSession(g.session, `${at}, session of ${k}`, { from: 'today', goal: k }, errs)
  }
}

/** Kinds and themes, over the edges of a month too. `days` in order; only what touches `mine` is said. */
function checkTurns(days: Obj[], mine: ReadonlySet<string>): string[] {
  const errs: string[] = []
  const on = new Map(days.map((d) => [str(d.day), d]))
  const next = (day: string, n: number) =>
    Array.from({ length: n }, (_, i) => on.get(addDays(day, i))).filter((d) => !!d)
  const touches = (ds: Obj[]) => ds.some((d) => mine.has(str(d.day)))
  const said = new Set<string>()
  for (const d of days) {
    const day = str(d.day)
    const [, after] = next(day, 2)
    if (after && str(after.day) === addDays(day, 1) && after.kind === d.kind && touches([d, after]))
      errs.push(`${str(after.day)}: ${str(d.kind)} two days in a row`)
    const same = next(day, 7).filter((x) => plain(str(x.theme)) === plain(str(d.theme)))
    const key = same.map((x) => x.day).join()
    if (str(d.theme) && same.length > 2 && touches(same) && !said.has(key)) {
      said.add(key)
      errs.push(`${str(same[2].day)}: theme "${str(d.theme)}" more than twice in 7 days`)
    }
    const week = next(day, 7)
    if (weekday(day) === 0 && week.length === 7 && touches(week)) {
      const kinds = new Set(week.map((x) => x.kind)).size
      if (kinds < 4) errs.push(`week of ${day}: ${kinds} lesson kinds, at least 4 are needed`)
    }
  }
  return errs
}

function checkGift(v: unknown, art: readonly string[], bad: (m: string) => void) {
  const e = Object.entries(isObj(v) ? v : {})
  const [k, n] = e[0] ?? []
  const ok =
    e.length === 1 &&
    (k === 'wear'
      ? str(n).includes(':') && art.includes(str(n))
      : !k!.includes(':') && art.includes(k!) && int(n, 1, 9999))
  if (!ok)
    bad(
      `${JSON.stringify(v)} must be one of ${art.join(', ')}: {"coins": 20} or {"wear": "hat:star"}`,
    )
}

function checkSeason(s: Obj, art: readonly string[], errs: string[]) {
  const bad = (m: string) => errs.push(`season: ${m}`)
  const known = { id: 60, title: 36, starts: 0, ends: 0, look: 0, rewards: 0, levels: 0 }
  fields(s, known, ['id', 'title', 'starts', 'ends', 'look', 'rewards', 'levels'], bad)
  const [a, b] = [Date.parse(str(s.starts)), Date.parse(str(s.ends))]
  const stops = Array.isArray(s.rewards) ? s.rewards.length : 0
  if (
    !/(Z|[+-]\d\d:\d\d)$/.test(str(s.starts)) ||
    !/(Z|[+-]\d\d:\d\d)$/.test(str(s.ends)) ||
    !(b > a)
  )
    bad('starts and ends must be moments like 2027-02-01T05:00:00Z, the first one first')
  else if (b - a < stops * 86_400_000) bad(`${stops} stops need ${stops} days`)
  if (s.look !== 'night' && s.look !== 'meadow') bad('look must be night or meadow')
  if (!int(stops, 1, 31)) bad('rewards must be a list of 1 to 31, one for each stop')
  else
    (s.rewards as unknown[]).forEach((g, i) => checkGift(g, art, (m) => bad(`stop ${i + 1}: ${m}`)))
  if (!Array.isArray(s.levels) || !s.levels.length) return bad('levels must be a list')
  let last = 0
  s.levels.forEach((l: unknown, i) => {
    const need = isObj(l) ? l.need : null
    if (!int(need, Math.max(last, 1), 999_999_999))
      bad(`goal ${i + 1}: need must be a whole number, not less than the goal before`)
    last = Number(need) || last
    checkGift(isObj(l) ? l.gift : null, art, (m) => bad(`goal ${i + 1}: ${m}`))
  })
}

/**
 * Every problem with a month, in words; none: it can be saved.
 * `before`: what was there already, `usesOf` the app and the older months. `others`: the other months' days, for the days around this one.
 */
export function checkMonth(
  raw: unknown,
  { before, others, art }: { before: Use[]; others: unknown[]; art: readonly string[] },
): string[] {
  if (!isObj(raw)) return ['the file must be one object: { "month": "2027-02", "days": [ … ] }']
  const errs: string[] = []
  const bad = (m: string) => errs.push(m)
  const known = { month: 0, from: 0, days: 0, weeks: 0, season: 0, studies: 0, plans: 0 }
  fields(raw, known, ['days', 'weeks'], bad)
  const want = span(raw)
  if (!want.length) bad('month must be like "2027-02", and from a day of it')
  for (const k of ['days', 'weeks', 'studies', 'plans'])
    if (raw[k] !== undefined && !(Array.isArray(raw[k]) && raw[k].every(isObj)))
      bad(`${k} must be a list of objects`)

  const days = list(raw.days)
  const have = days.map((d) => str(d.day))
  for (const d of want) if (!have.includes(d)) bad(`${d}: this day is missing`)
  have.forEach((d, i) => {
    if (want.length && !want.includes(d))
      bad(`${d || 'a day without "day"'}: not a day of the month`)
    if (have.indexOf(d) !== i) bad(`${d}: this day is there twice`)
  })
  for (const d of days) checkDay(d, errs)

  const weeks = list(raw.weeks)
  for (const d of want)
    if (weekday(d) === 0 && !weeks.some((w) => w.week === d)) bad(`week ${d}: this week is missing`)
  weeks.forEach((w, i) => {
    const at = `week ${str(w.week) || i + 1}`
    fields(w, { week: 0, quests: 0 }, [], (m) => bad(`${at}: ${m}`))
    if (!isDay(w.week) || weekday(w.week) !== 0) bad(`${at}: it must be a Sunday`)
    if (weeks.findIndex((x) => x.week === w.week) !== i) bad(`${at}: it is there twice`)
    const q = list(w.quests)
    if (q.length !== 3 || new Set(q.map((x) => x.kind)).size !== 3)
      bad(`${at}: three kinds of quest`)
    for (const x of q) {
      if (!WEEKLY.includes(str(x.kind))) bad(`${at}: kind must be one of ${WEEKLY.join(', ')}`)
      if (!int(x.target, 1, 7)) bad(`${at}: target must be 1 to 7`)
      fields(x, { kind: 0, target: 0, title: 36 }, ['title'], (m) => bad(`${at}: ${m}`))
    }
  })

  if (raw.season != null) {
    if (isObj(raw.season)) checkSeason(raw.season, art, errs)
    else bad('season must be an object')
  }

  for (const s of list(raw.studies)) {
    const at = (m: string) => bad(`study ${str(s.slug)}: ${m}`)
    const f = { slug: 60, title: 36, description: 120, position: 0, from_date: 0, days: 0 }
    fields(s, f, ['slug', 'title', 'description', 'position', 'days'], at)
    if (!/^[a-z0-9-]+$/.test(str(s.slug))) at('slug must be like new-beginnings')
    if (!int(s.position, 1, 9999)) at('position must be a whole number: the lowest comes first')
    if (s.from_date != null && !isDay(s.from_date)) at('from_date must be a day')
    if (!int(list(s.days).length, 1, 31)) at('1 to 31 days are needed')
    list(s.days).forEach((d, i) => {
      const on = (m: string) => at(`day ${i + 1}: ${m}`)
      const g = { title: 60, passage: 0, read_minutes: 0, question: 200 }
      fields(d, g, ['title', 'question'], on)
      if (!reading(d.passage)) on('passage must exist, like PSA.23 or PSA.23.1-6')
      if (!int(d.read_minutes, 1, 60)) on('read_minutes must be 1 to 60')
    })
  }
  for (const p of list(raw.plans)) {
    const at = (m: string) => bad(`plan ${str(p.id)}: ${m}`)
    const f = { id: 60, title: 20, icon: 0, minutes: 0, blurb: 80, position: 0, days: 0 }
    fields(p, f, ['id', 'title', 'blurb', 'position', 'days'], at)
    if (!/^[a-z0-9-]+$/.test(str(p.id))) at('id must be like ruth-4')
    if (!PLAN_ICONS.includes(str(p.icon))) at(`icon must be one of ${PLAN_ICONS.join(', ')}`)
    if (!int(p.minutes, 1, 60)) at('minutes must be 1 to 60')
    if (!int(p.position, 1, 9999)) at('position must be a whole number')
    const ds = Array.isArray(p.days) ? p.days : []
    if (!ds.length) at('days must be a list like ["RUT.1", "RUT.2"]')
    ds.forEach((d: unknown, i) => {
      if (!reading(d)) at(`day ${i + 1}: ${String(d)} does not exist`)
      if (ds.indexOf(d) !== i) at(`day ${i + 1}: ${String(d)} is there twice`)
    })
  }

  errs.push(...twice(usesOf(raw), before))
  const around = others.flatMap((o) => list(isObj(o) ? o.days : null))
  const all = [...around.filter((d) => !have.includes(str(d.day))), ...days]
    .filter((d) => isDay(d.day))
    .sort((a, b) => str(a.day).localeCompare(str(b.day)))
  errs.push(...checkTurns(all, new Set(have)))
  return errs
}

// ---------------------------------------------------------------- SQL

const q = (v: unknown) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`)
const json = (v: unknown) => (v == null ? 'null' : `${q(JSON.stringify(v))}::jsonb`)
const inList = (v: unknown[]) => `(${v.map(q).join(', ')})`

const dayRow = (d: Obj) =>
  `(${q(d.day)}, ${q(d.kind)}, ${q(d.theme)}, ${q(d.passage)}, ${json(d.quests)},\n  ${json(d.scripts)},\n  ${json(d.goals)})`
const DAY_INSERT =
  'insert into content_daily as c (day, kind, theme, passage, quests, scripts, goals) values\n'
const DAY_UPDATE =
  'on conflict (day) do update set kind = excluded.kind, theme = excluded.theme, passage = excluded.passage,\n  quests = excluded.quests, scripts = excluded.scripts, goals = excluded.goals'

/** All of it as drafts. Again: drafts get the file's words, what is published stays as it is. */
export function draftSql(m: Obj): string {
  const out = [
    `-- ${str(m.month)}, made by \`pnpm content:sql\`: change the JSON file, not this one. Everything is a draft until publish.sql.`,
    '-- Safe to run again: drafts get the words of the file, what is published stays as it is.',
    'begin;',
  ]
  const days = list(m.days)
  if (days.length)
    out.push(
      `${DAY_INSERT}${days.map(dayRow).join(',\n')}\n${DAY_UPDATE}\n  where c.status = 'draft';`,
    )
  const weeks = list(m.weeks)
  if (weeks.length)
    out.push(
      `insert into content_weekly as c (week, quests) values\n${weeks.map((w) => `(${q(w.week)}, ${json(w.quests)})`).join(',\n')}\non conflict (week) do update set quests = excluded.quests where c.status = 'draft';`,
    )
  const s = m.season
  if (isObj(s))
    out.push(
      `insert into seasons as c (id, title, starts, ends, stops, look, rewards, levels) values\n(${[s.id, s.title, s.starts, s.ends].map(q).join(', ')}, ${(s.rewards as unknown[]).length}, ${q(s.look)},\n  ${json(s.rewards)},\n  ${json(s.levels)})\non conflict (id) do update set title = excluded.title, starts = excluded.starts, ends = excluded.ends, stops = excluded.stops,\n  look = excluded.look, rewards = excluded.rewards, levels = excluded.levels where c.status = 'draft';`,
    )
  const read = (v: unknown) => {
    const r = reading(v)!
    return `${q(r.book_id)}, ${r.chapter}, ${r.verse_start ?? 'null::int'}, ${r.verse_end ?? 'null::int'}`
  }
  for (const t of list(m.studies)) {
    const ds = list(t.days)
    out.push(
      `insert into studies as c (slug, title, description, total_days, position, from_date) values\n(${q(t.slug)}, ${q(t.title)}, ${q(t.description)}, ${ds.length}, ${Number(t.position)}, ${q(t.from_date)})\non conflict (slug) do update set title = excluded.title, description = excluded.description, total_days = excluded.total_days,\n  position = excluded.position, from_date = excluded.from_date where c.status = 'draft';`,
      `delete from study_days d using studies s where s.id = d.study_id and s.slug = ${q(t.slug)} and s.status = 'draft';`,
      `insert into study_days (study_id, day_number, title, book_id, chapter, verse_start, verse_end, read_minutes, question)\nselect s.id, d.* from studies s, (values\n${ds.map((d, i) => `  (${i + 1}, ${q(d.title)}, ${read(d.passage)}, ${Number(d.read_minutes)}, ${q(d.question)})`).join(',\n')}\n) d(day_number, title, book_id, chapter, verse_start, verse_end, read_minutes, question)\n where s.slug = ${q(t.slug)} and s.status = 'draft';`,
    )
  }
  for (const p of list(m.plans))
    out.push(
      `insert into reading_plans as c (id, title, icon, minutes, blurb, position) values\n(${[p.id, p.title, p.icon].map(q).join(', ')}, ${Number(p.minutes)}, ${q(p.blurb)}, ${Number(p.position)})\non conflict (id) do update set title = excluded.title, icon = excluded.icon, minutes = excluded.minutes, blurb = excluded.blurb,\n  position = excluded.position where c.status = 'draft';`,
      `delete from reading_plan_days d using reading_plans p where p.id = d.plan_id and p.id = ${q(p.id)} and p.status = 'draft';`,
      `insert into reading_plan_days (plan_id, day_number, book_id, chapter, verse_start, verse_end)\nselect p.id, d.* from reading_plans p, (values\n${(p.days as unknown[]).map((d, i) => `  (${i + 1}, ${read(d)})`).join(',\n')}\n) d(day_number, book_id, chapter, verse_start, verse_end) where p.id = ${q(p.id)} and p.status = 'draft';`,
    )
  return `${[...out, 'commit;'].join('\n\n')}\n`
}

/** Everything of the file, and nothing else, goes to the players on its day. */
export function publishSql(m: Obj): string {
  const out = [
    `-- Publishes ${str(m.month)}. Run it after the drafts, once they are read.`,
    'begin;',
  ]
  const on = (table: string, col: string, keys: unknown[]) =>
    keys.length &&
    out.push(
      `update ${table} set status = 'published' where ${col} in ${inList(keys)} and status = 'draft';`,
    )
  on(
    'content_daily',
    'day',
    list(m.days).map((d) => d.day),
  )
  on(
    'content_weekly',
    'week',
    list(m.weeks).map((w) => w.week),
  )
  on(
    'studies',
    'slug',
    list(m.studies).map((s) => s.slug),
  )
  on(
    'reading_plans',
    'id',
    list(m.plans).map((p) => p.id),
  )
  on('seasons', 'id', isObj(m.season) ? [m.season.id] : [])
  return `${[...out, 'commit;'].join('\n')}\n`
}

/** One day again, with the file's words, whether it is a draft or published: that does not change. Null: not a day of the file. */
export function swapSql(m: Obj, day: string): string | null {
  const d = list(m.days).find((x) => x.day === day)
  return d
    ? `-- ${day} with other words. Draft stays draft, published stays published: phones have it within a day.\n${DAY_INSERT}${dayRow(d)}\n${DAY_UPDATE};\n`
    : null
}

export { MAX_STEPS }
