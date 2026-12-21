/**
 * The first lesson (onboarding steps 3 to 5): John 3:16 in the King James Version, read, filled in and said back.
 * Pure rules and copy; the screens in app/(auth)/onboarding/ draw them. The copy comes from the design lab (final).
 */
import type { SheepMood } from './rive-contract'

export const LESSON_REF = 'JOHN 3:16'
export const LESSON_VERSION = 'KING JAMES VERSION'

/** The verse, one fading line at a time (step 3). */
export const VERSE_LINES = [
  'For God so loved the world,',
  'that he gave his only begotten Son,',
  'that whosoever believeth in him',
  'should not perish,',
  'but have everlasting life.',
] as const

/** Step 3 timing: the first line shows after FIRST_MS, then one more every STEP_MS. */
export const READ_FIRST_MS = 900
export const READ_STEP_MS = 1250

/** The two blanks of step 4, in the order they are asked. Each is answered from its own three words. */
export const BLANKS = [
  { ok: 'loved', opts: ['feared', 'loved', 'forgot'], yes: 'Yes! He loved the world.' },
  { ok: 'believeth', opts: ['believeth', 'hideth', 'doubteth'], yes: 'Yes! Believing is the way in.' },
] as const

/** The sentence of step 4 around its blanks: text, blank 0, text, blank 1, text. */
export const BLANK_TEXT = [
  'For God so ',
  ' the world, that he gave his only begotten Son, that whosoever ',
  ' in him should not perish, but have everlasting life.',
] as const

/** What goes inside an empty blank, so it keeps its width. */
export const NBSP = ' '

/** `now` is the blank being asked (0, 1), or BLANKS.length once both are filled. */
export type BlanksState = { now: number }
export const startBlanks = (): BlanksState => ({ now: 0 })
export const blanksDone = (s: BlanksState) => s.now >= BLANKS.length

export type PickResult =
  | { result: 'ignored'; state: BlanksState }
  | { result: 'wrong'; state: BlanksState; mood: SheepMood; say: string }
  | { result: 'right'; state: BlanksState; mood: SheepMood; say: string; done: boolean }

/** Taps `word` as the answer to the blank being asked. A wrong word changes nothing; a right one moves on. */
export function pickWord(s: BlanksState, word: string): PickResult {
  if (blanksDone(s)) return { result: 'ignored', state: s }
  const q = BLANKS[s.now]
  if (word !== q.ok) return { result: 'wrong', state: s, mood: 'sad', say: 'Almost! Try another.' }
  const state = { now: s.now + 1 }
  return { result: 'right', state, mood: 'celebrate', say: q.yes, done: blanksDone(state) }
}

/** Step 5: holding the ring for this long says the verse back. Letting go drains it. */
export const HOLD_MS = 1500
export const DRAIN_MS = 400

/** The seeds the first lesson pays (written to the ledger at sign-up, reason `session`, ref `onboarding-lesson`). */
export const LESSON_SEEDS = 5
