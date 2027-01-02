/**
 * The guided session engine, as pure rules (no React, no storage). The Session screen owns one `Run` and each step
 * component owns its small local state; every decision either of them makes is a function here so it can be tested.
 */
import { optLabel, type Ctx, type Option, type PickStep } from './session-scripts'

// ---------------------------------------------------------------- the run (which step, what was chosen)

export type Run = {
  /** Current step, 0-based. */
  i: number
  ctx: Ctx
  /** The user did something (a choice, a tap): leaving now asks first. */
  touched: boolean
  finished: boolean
  /** The step the run resumed on, so "Welcome back" shows once and only if nothing was touched yet. */
  resumedAt: number | null
}

export const startRun = (saved?: { step: number; ctx: Ctx } | null, total = 1): Run => {
  const i = saved && Number.isInteger(saved.step) ? Math.min(Math.max(saved.step, 0), total - 1) : 0
  return {
    i,
    ctx: saved ? { ...saved.ctx } : {},
    touched: false,
    finished: false,
    resumedAt: saved && i > 0 ? i : null,
  }
}

export type RunAction =
  | { type: 'touch' }
  | { type: 'choose'; key: string; value: string | string[]; extra?: Ctx }
  | { type: 'next'; total: number }

export function runReducer(r: Run, a: RunAction): Run {
  switch (a.type) {
    case 'touch':
      return r.touched ? r : { ...r, touched: true }
    case 'choose':
      return { ...r, touched: true, ctx: { ...r.ctx, ...a.extra, [a.key]: a.value } }
    case 'next':
      if (r.finished) return r
      return r.i >= a.total - 1 ? { ...r, finished: true } : { ...r, i: r.i + 1, touched: true }
  }
}

/** Leaving asks first only when there is something to lose: past step 1, or after any interaction. */
export const needsLeaveSheet = (r: Run) => r.i > 0 || r.touched

/** What the sheep says on entering a step: "Welcome back" on the resumed step until the user does something. */
export const stepSay = (r: Run, say: string, total: number) =>
  r.resumedAt === r.i && !r.touched ? `Welcome back! Step ${r.i + 1} of ${total}.` : say

// ---------------------------------------------------------------- pick / quiz

export type PickResult = { good: boolean; line: string; mood: 'excited' | 'thinking' }

/** Quiz feedback for the picked option. A wrong answer is a lesson, never a block. */
export function pickResult(
  step: Pick<PickStep, 'ok' | 'yes' | 'no'>,
  picked: number,
): PickResult | null {
  if (step.ok === undefined) return null
  return picked === step.ok
    ? { good: true, line: step.yes ?? '', mood: 'excited' }
    : { good: false, line: step.no ?? '', mood: 'thinking' }
}

/** The context a pick writes: the label under `key`, and an `<key>Id` when the option carries an id (a friend). */
export function pickChoice(key: string, o: Option): { value: string; extra?: Ctx } {
  const value = optLabel(o)
  return typeof o === 'object' && o.id ? { value, extra: { [`${key}Id`]: o.id } } : { value }
}

// ---------------------------------------------------------------- multi

/** Toggle a chip. At the limit a new chip is refused (`full`) so the screen can say "Just 3 for now". */
export function multiToggle(
  sel: readonly number[],
  k: number,
  n: number,
): { sel: number[]; full: boolean } {
  if (sel.includes(k)) return { sel: sel.filter((x) => x !== k), full: false }
  if (sel.length >= n) return { sel: [...sel], full: true }
  return { sel: [...sel, k].sort((a, b) => a - b), full: false }
}

// ---------------------------------------------------------------- fill

/** Tap a word: it fills the next blank only if it is the right one; a wrong word leaves the blank empty (it shakes). */
export function fillTap(
  vals: readonly (string | null)[],
  word: string,
  answers: readonly string[],
): { vals: (string | null)[]; ok: boolean; done: boolean } | null {
  const k = vals.indexOf(null)
  if (k < 0) return null
  if (word !== answers[k]) return { vals: [...vals], ok: false, done: false }
  const next = vals.map((v, j) => (j === k ? word : v))
  return { vals: next, ok: true, done: !next.includes(null) }
}

// ---------------------------------------------------------------- hold to pray

export const HOLD_MS = 2400

/** Ring progress 0..1 for a hold that started `elapsed` ms ago having already reached `from`. */
export const holdProgress = (elapsed: number, from = 0) =>
  Math.min(1, Math.max(0, from + elapsed / HOLD_MS))

/** What releasing the circle does: nothing before it started or once complete; otherwise the ring resets and the sheep says keep holding. */
export const holdRelease = (p: number): { reset: boolean; say: string | null } =>
  p > 0 && p < 1
    ? { reset: true, say: 'Keep holding. I am right here.' }
    : { reset: false, say: null }

// ---------------------------------------------------------------- order and match

/** The places 0 to n-1, mixed: the same each time for the same words, and never in their right order. */
export function mixed(words: readonly string[]): number[] {
  let seed = [...words.join('|')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  const out = words.map((_, i) => i)
  for (let i = out.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) >>> 0
    const j = (seed >>> 16) % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out.some((k, i) => k !== i) ? out : [...out.slice(1), out[0]]
}

// ---------------------------------------------------------------- still

/** One breath, in and out. */
export const BREATH_MS = 8000
/** What is left of the quiet by the clock: a phone that slept in between has not stopped it. */
export const quietLeft = (since: number, now: number, seconds: number) =>
  Math.max(0, Math.ceil(seconds - (now - since) / 1000))

// ---------------------------------------------------------------- a reminder for tonight

/** 20:00 today; in the evening an hour from now, and never after 22:00. Null: too late today. */
export function tonight(now: Date): Date | null {
  const at = (h: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), h)
  const hour = new Date(now.getTime() + 3_600_000)
  const when = hour > at(20) ? hour : at(20)
  return when <= at(22) ? when : null
}

// ---------------------------------------------------------------- done screen

export const MAX_SPROUTS = 7

/** The strip of seven plots: one sprout per session finished today, the newest grows in. */
export function sproutStrip(done: number) {
  const n = Math.min(Math.max(done, 0), MAX_SPROUTS)
  return Array.from({ length: MAX_SPROUTS }, (_, k) => ({
    k,
    grown: k < n,
    isNew: n > 0 && k === n - 1,
    // 14..22 px tall, varied by position like the lab's `(k*7)%9`
    h: 14 + ((k * 7) % 9),
  }))
}

/** "N sprouts today" caption for the strip. */
export const sproutCaption = (done: number) => `${done} ${done === 1 ? 'sprout' : 'sprouts'} today`

/** The line under the headline telling what is left: goals for a Today session, crates for a quest. */
export function whatsLeft(
  from: 'today' | 'quests',
  o: { goalsDone: number; goalsTotal: number; questsDone: number; questsTotal: number },
): string {
  if (from === 'today') {
    const left = o.goalsTotal - o.goalsDone
    return left <= 0
      ? 'The evening star is waiting on your path.'
      : `${left} ${left === 1 ? 'goal' : 'goals'} left on today’s path.`
  }
  if (o.questsDone >= o.questsTotal) return 'Every crate is yours today!'
  if (o.questsDone >= 2) return 'A harvest crate is ready to open.'
  const left = 2 - o.questsDone
  return `${left} more ${left === 1 ? 'quest' : 'quests'} to open a crate.`
}

/** The streak tile: the first session of the day moves the streak, later ones keep it safe. */
export const streakTile = (first: boolean) => (first ? 'Streak +1' : 'Streak safe')
