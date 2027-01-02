/**
 * Guided session scripts: the types, the build-time validator and the loader (pure; no React, no storage).
 * Scripts are bundled JSON (data/sessions/scripts.json) keyed by session id. Scripture is never copied into a script:
 * cards, fill and confirm point at the bundled KJV with a ref such as "PSA.23.1-2" and the text is read when the script
 * is resolved. Scheduled ones (docs/content.md) come in through `setScriptSource`.
 */
import bundled from '../data/sessions/scripts.json'
import { getBook } from '../constants/books'
import { getChapterText } from './bible-text'
import { SHEEP_MOODS, type SheepMood } from './rive-contract'

export const SESSION_IDS = ['read', 'pray', 'love', 'q0', 'q1', 'q2', 'q3', 'qc'] as const
export type SessionId = (typeof SESSION_IDS)[number]
export const isSessionId = (v: unknown): v is SessionId => SESSION_IDS.includes(v as SessionId)

/** What the user chose so far (a friend's name, a picked line). Saved with Resume. */
export type Ctx = Record<string, string | string[]>

/** `PSA.23.1-2`: book id, chapter, first verse and (optional) last verse. */
export type Ref = { book: string; chapter: number; from: number; to: number }
export const REF_RE = /^([1-3]?[A-Z]{2,3})\.(\d{1,3})\.(\d{1,3})(?:-(\d{1,3}))?$/

export function parseRef(s: string): Ref | null {
  const m = REF_RE.exec(s)
  if (!m) return null
  const from = Number(m[3])
  const to = m[4] ? Number(m[4]) : from
  return to >= from ? { book: m[1], chapter: Number(m[2]), from, to } : null
}

const bookName = (id: string) => {
  const n = getBook(id).name
  return n === 'Psalms' ? 'Psalm' : n
}
export const refLabel = (r: Ref) =>
  `${bookName(r.book)} ${r.chapter}:${r.from}${r.to > r.from ? `-${r.to}` : ''}`

export type Verse = { verse: number; text: string }
/** The verses a ref points at, from the bundled KJV. Empty when the ref does not exist. */
export const refVerses = (r: Ref): Verse[] =>
  getChapterText(r.book, r.chapter).filter((v) => v.verse >= r.from && v.verse <= r.to)

export type Option = string | { label: string; sub?: string; id?: string }
export const optLabel = (o: Option) => (typeof o === 'string' ? o : o.label)

type Base = { title: string; sub?: string; say: string; mood: SheepMood }
export type CardsStep = Base & { type: 'cards'; cards: string[] | 'passage'; big?: boolean }
export type PickStep = Base & {
  type: 'pick'
  key?: string
  opts: Option[] | 'lines' | 'friends'
  /** Index of the right answer: makes the step a quiz. Wrong answers never block. */
  ok?: number
  yes?: string
  no?: string
  why?: string
  /** Offers an optional line of the player's own under the picked answer. */
  sayWhy?: boolean
}
export type MultiStep = Base & { type: 'multi'; key: string; n: number; opts: string[] }
export type HoldStep = Base & { type: 'hold'; label: string; go?: string }
export type FillStep = Base & { type: 'fill'; ref: string; blanks: string[]; bank: string[] }
export type ConfirmStep = Base & {
  type: 'confirm'
  body?: string
  ref?: string
  note?: string
  go?: string
  /** A secondary link that saves and leaves. */
  later?: string
}
export type StoryStep = Base & { type: 'story'; pages: string[] }
/** A short prayer to God. `Make it mine` opens a field that begins with the first line. */
export type LetterStep = Base & { type: 'letter'; lines: string[] }
export type StillStep = Base & { type: 'still'; ref: string; seconds: 30 | 60 | 120 }
/** `items` are in their right order; the phone mixes them. */
export type OrderStep = Base & { type: 'order'; items: string[]; yes: string }
export type MatchStep = Base & { type: 'match'; pairs: [string, string][]; yes: string }
export type TruthStep = Base & {
  type: 'truth'
  text: string
  ok: boolean
  yes: string
  no: string
  why: string
  ref: string
}
/** Five faces, kept in the journal. Nothing is counted. */
export type ScaleStep = Base & { type: 'scale' }
export type DoStep = Base & { type: 'do'; body: string; note?: string }
/** An answer in the player's own words. It goes to their journal only, never into `Ctx`, which the server sees. */
export type WriteStep = Base & {
  type: 'write'
  key: string
  /** Up to 3 openings, as chips that fill in the beginning. */
  starters?: string[]
  /** How many short fields, 1 to 3. One of them written is enough. */
  fields?: number
  /** What the journal files it under; `answer` when left out. */
  kind?: EntryKind
  ref?: string
  private?: boolean
}
/** The longest a written answer may be. */
export const WRITE_MAX = 1000
export const ENTRY_KINDS = ['gratitude', 'prayer', 'reflection', 'answer', 'journal'] as const
export type EntryKind = (typeof ENTRY_KINDS)[number]
export type Step =
  | CardsStep
  | PickStep
  | MultiStep
  | HoldStep
  | FillStep
  | ConfirmStep
  | StoryStep
  | LetterStep
  | StillStep
  | OrderStep
  | MatchStep
  | TruthStep
  | ScaleStep
  | DoStep
  | WriteStep
export type StepType = Step['type']

export const MAX_STEPS = 8

export type Script = {
  from: 'today' | 'quests'
  /** The Today goal this session finishes. */
  goal?: 'read' | 'pray' | 'love'
  /** The daily quest this session finishes. */
  quest?:
    'read-luke-2' | 'answer-question' | 'memorize-verse' | 'practice-gratitude' | 'circle-prayed'
  color: string
  bg: string
  /** Headline and line of the Done screen. */
  done: [string, string]
  steps: Step[]
}
export type Scripts = Record<SessionId, Script>

// ---------------------------------------------------------------- templates

/** `{who|your friend}`: the picked value, or the fallback. A list is joined with commas. `{ask:lower|peace}` lower-cases a pick mid-sentence. */
export function fill(text: string, ctx: Ctx): string {
  return text.replace(
    /\{(\w+)(:lower)?(?:\|([^}]*))?\}/g,
    (_, key: string, lower?: string, fallback = '') => {
      const v = ctx[key]
      const s = (Array.isArray(v) ? v.join(', ') : v) || fallback
      return lower ? s.toLowerCase() : s
    },
  )
}

// ---------------------------------------------------------------- validator

const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
/** A list of `min` to `max` texts, no two the same. */
const isTexts = (v: unknown, min: number, max: number): v is string[] =>
  Array.isArray(v) &&
  v.length >= min &&
  v.length <= max &&
  v.every(isStr) &&
  new Set(v).size === v.length

/** True when the ref points at verses that exist in the bundled KJV. */
export function refExists(s: unknown): boolean {
  const r = typeof s === 'string' ? parseRef(s) : null
  if (!r) return false
  try {
    return refVerses(r).length === r.to - r.from + 1
  } catch {
    return false
  }
}

/** Every problem with a script, as readable lines; an empty list means it is valid. Run by the Jest build check. */
export function validateScript(id: string, raw: unknown): string[] {
  const errs: string[] = []
  const bad = (m: string) => errs.push(`${id}: ${m}`)
  if (!isObj(raw)) return [`${id}: not an object`]
  if (raw.from !== 'today' && raw.from !== 'quests') bad('from must be today or quests')
  if (!isStr(raw.color) || !/^#[0-9A-Fa-f]{6}$/.test(raw.color)) bad('color must be #RRGGBB')
  if (!isStr(raw.bg) || !/^#[0-9A-Fa-f]{6}$/.test(raw.bg)) bad('bg must be #RRGGBB')
  if (!Array.isArray(raw.done) || raw.done.length !== 2 || !raw.done.every(isStr))
    bad('done must be [headline, line]')
  if (!!raw.goal === !!raw.quest) bad('exactly one of goal or quest is required')
  if (!Array.isArray(raw.steps) || raw.steps.length < 1 || raw.steps.length > MAX_STEPS)
    return [...errs, `${id}: 1 to ${MAX_STEPS} steps`]
  raw.steps.forEach((s: unknown, i: number) => {
    const at = (m: string) => bad(`step ${i + 1}: ${m}`)
    if (!isObj(s)) return at('not an object')
    for (const k of ['title', 'say'] as const) if (!isStr(s[k])) at(`${k} is required`)
    if (!SHEEP_MOODS.includes(s.mood as SheepMood)) at(`unknown mood ${String(s.mood)}`)
    switch (s.type) {
      case 'cards':
        if (
          s.cards !== 'passage' &&
          !(Array.isArray(s.cards) && s.cards.length > 0 && s.cards.every(refExists))
        )
          at('cards must be "passage" or refs that exist in the KJV')
        break
      case 'pick': {
        const opts = s.opts
        if (opts !== 'lines' && opts !== 'friends') {
          if (!Array.isArray(opts) || opts.length < 2) at('pick needs 2+ options')
          else if (
            s.ok !== undefined &&
            !(Number.isInteger(s.ok) && (s.ok as number) >= 0 && (s.ok as number) < opts.length)
          )
            at('ok is outside the options')
        } else if (s.ok !== undefined) at('a dynamic list cannot be a quiz')
        if (s.ok !== undefined && !(isStr(s.yes) && isStr(s.no)))
          at('a quiz needs yes and no lines')
        if (s.ok === undefined && !isStr(s.key))
          at('a plain pick needs a key to remember the choice')
        if (s.sayWhy !== undefined && (typeof s.sayWhy !== 'boolean' || s.ok !== undefined))
          at('sayWhy is true or false, and not for a quiz')
        break
      }
      case 'multi':
        if (!isStr(s.key)) at('multi needs a key')
        if (
          !Array.isArray(s.opts) ||
          !Number.isInteger(s.n) ||
          (s.n as number) < 1 ||
          (s.n as number) > s.opts.length
        )
          at('multi needs options and 1 <= n <= options')
        break
      case 'hold':
        if (!isStr(s.label)) at('hold needs a label')
        break
      case 'fill': {
        const verses = refExists(s.ref) ? refVerses(parseRef(s.ref as string)!) : []
        const text = verses.map((v) => v.text).join(' ')
        const blanks = Array.isArray(s.blanks) ? (s.blanks as unknown[]).filter(isStr) : []
        let from = 0
        let ok = verses.length > 0 && blanks.length > 0
        for (const b of blanks) {
          const k = text.toLowerCase().indexOf(b.toLowerCase(), from)
          if (k < 0) ok = false
          from = k + b.length
        }
        if (!ok) at('every blank must appear, in order, in the ref')
        if (!Array.isArray(s.bank) || !blanks.every((b) => (s.bank as unknown[]).includes(b)))
          at('the word bank must hold every blank')
        break
      }
      case 'confirm':
        if (!isStr(s.body) && !refExists(s.ref)) at('confirm needs a body or a ref that exists')
        break
      case 'story':
        if (!isTexts(s.pages, 2, 6)) at('story needs 2 to 6 different pages')
        break
      case 'letter':
        if (!isTexts(s.lines, 2, 8)) at('letter needs 2 to 8 different lines')
        break
      case 'still':
        if (!refExists(s.ref)) at('still needs a ref that exists in the KJV')
        if (![30, 60, 120].includes(s.seconds as number)) at('seconds must be 30, 60 or 120')
        break
      case 'order':
        if (!isTexts(s.items, 3, 5)) at('order needs 3 to 5 different items, in the right order')
        if (!isStr(s.yes)) at('order needs a yes line')
        break
      case 'match': {
        const pairs = Array.isArray(s.pairs) ? (s.pairs as unknown[]) : []
        const side = (k: number) => pairs.map((p) => (Array.isArray(p) ? p[k] : null))
        if (
          !pairs.every((p) => Array.isArray(p) && p.length === 2) ||
          !isTexts(side(0), 3, 4) ||
          !isTexts(side(1), 3, 4)
        )
          at('match needs 3 or 4 pairs like ["left", "right"], nothing twice on a side')
        if (!isStr(s.yes)) at('match needs a yes line')
        break
      }
      case 'truth':
        for (const k of ['text', 'yes', 'no', 'why'] as const)
          if (!isStr(s[k])) at(`truth needs ${k}`)
        if (typeof s.ok !== 'boolean') at('ok must be true or false')
        if (!refExists(s.ref)) at('truth needs a ref that exists in the KJV')
        break
      case 'scale':
        break
      case 'do':
        if (!isStr(s.body)) at('do needs a body')
        if (s.note !== undefined && !isStr(s.note)) at('note must be text')
        break
      case 'write': {
        if (!isStr(s.key)) at('write needs a key')
        const st = s.starters
        if (st !== undefined && !(Array.isArray(st) && st.length <= 3 && st.every(isStr)))
          at('starters must be up to 3 texts')
        if (s.fields !== undefined && ![1, 2, 3].includes(s.fields as number))
          at('fields must be 1 to 3')
        if (s.kind !== undefined && !ENTRY_KINDS.includes(s.kind as EntryKind))
          at(`unknown kind ${String(s.kind)}`)
        if (s.ref !== undefined && !refExists(s.ref)) at('ref does not exist')
        if (s.private !== undefined && typeof s.private !== 'boolean')
          at('private is true or false')
        break
      }
      default:
        at(`unknown step type ${String(s.type)}`)
    }
  })
  return errs
}

export function validateScripts(raw: unknown): string[] {
  if (!isObj(raw)) return ['scripts: not an object']
  const errs = SESSION_IDS.flatMap((id) =>
    id in raw ? validateScript(id, raw[id]) : [`${id}: missing`],
  )
  return [
    ...errs,
    ...Object.keys(raw)
      .filter((k) => !isSessionId(k))
      .map((k) => `${k}: unknown session id`),
  ]
}

// ---------------------------------------------------------------- source

/** Where scripts come from. The bundled ones, until lib/quest-store.ts puts today's in front of them. */
export type ScriptSource = { get: (id: SessionId) => Script | undefined }

export const bundledSource: ScriptSource = { get: (id) => (bundled as unknown as Scripts)[id] }
let source: ScriptSource = bundledSource
export const setScriptSource = (s: ScriptSource) => {
  source = s
}

export function getScript(id: SessionId): Script {
  const s = source.get(id)
  if (!s) throw new Error(`no script for session ${id}`)
  return s
}

// ---------------------------------------------------------------- runtime pieces (resolved per run)

export type Card = { label: string; verses: Verse[] }

/** The passage a `read` session walks: a chapter, or one fixed to Psalm 23 when nothing is planned. */
export type Passage = { book: string; chapter: number }
export const DEFAULT_PASSAGE: Passage = { book: 'PSA', chapter: 23 }
const CARD_VERSES = 4

/** A chapter as reading cards: two verses a card for a short psalm, four for the rest. */
export function passageCards(p: Passage): Card[] {
  const all = getChapterText(p.book, p.chapter)
  if (all.length === 0) return []
  const per = all.length <= 6 ? 2 : CARD_VERSES
  const out: Card[] = []
  for (let i = 0; i < all.length; i += per) {
    const v = all.slice(i, i + per)
    out.push({
      label: refLabel({
        book: p.book,
        chapter: p.chapter,
        from: v[0].verse,
        to: v[v.length - 1].verse,
      }),
      verses: v,
    })
  }
  return out
}

export const refCard = (s: string): Card => {
  const r = parseRef(s)!
  return { label: refLabel(r), verses: refVerses(r) }
}

export const passageLabel = (p: Passage) => `${bookName(p.book)} ${p.chapter}`

/** Lines to pick from for a passage: hand-written for Psalm 23, else the first clause of up to five verses spread over the chapter. */
const LINES: Record<string, string[]> = {
  'PSA.23': [
    'The LORD is my shepherd; I shall not want.',
    'He leadeth me beside the still waters.',
    'He restoreth my soul.',
    'Thou art with me.',
    'Goodness and mercy shall follow me.',
  ],
}
export function passageLines(p: Passage): string[] {
  const curated = LINES[`${p.book}.${p.chapter}`]
  if (curated) return curated
  const all = getChapterText(p.book, p.chapter)
  const n = Math.min(5, all.length)
  const clause = (t: string) => {
    const first = t.split(/[:;]/)[0].trim()
    const cut = first.length > 56 ? `${first.slice(0, 56).replace(/\s+\S*$/, '')}…` : first
    return /[.!?…]$/.test(cut) ? cut : `${cut}.`
  }
  return Array.from({ length: n }, (_, i) => all[Math.floor((i * all.length) / n)]).map((v) =>
    clause(v.text),
  )
}

/** The sentence a fill step shows: the verse with each blank swapped for `{}` (first match, in order). */
export function fillText(ref: string, blanks: readonly string[]): string {
  let text = refVerses(parseRef(ref)!)
    .map((v) => v.text)
    .join(' ')
  let from = 0
  for (const b of blanks) {
    const k = text.toLowerCase().indexOf(b.toLowerCase(), from)
    text = `${text.slice(0, k)}{}${text.slice(k + b.length)}`
    from = k + 2
  }
  return text
}

// ---------------------------------------------------------------- where each session is reached from

/** The session each Today goal opens. */
export const SESSION_FOR_GOAL = {
  read: 'read',
  pray: 'pray',
  love: 'love',
} as const satisfies Record<string, SessionId>

/** The session each daily quest opens (quest ids are the ones in lib/quests.ts). */
export const SESSION_FOR_QUEST = {
  'read-luke-2': 'q0',
  'answer-question': 'q1',
  'memorize-verse': 'q2',
  'practice-gratitude': 'q3',
  'circle-prayed': 'qc',
} as const satisfies Record<NonNullable<Script['quest']>, SessionId>

/** Steps in a session (the "n of N" on a Today row or a quest card). */
export const stepCount = (id: SessionId) => getScript(id).steps.length
