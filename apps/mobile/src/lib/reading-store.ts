/**
 * The device's Study state: one record per signed-in user, saved on the device so reading, plans, highlights and notes
 * survive a relaunch and work offline. Same shape as today-store.ts: pure rules in reading-state.ts, then `commit`
 * saves and notifies. The sync hook (hooks/use-reading-sync.ts) sends the outbox to the server.
 */
import * as clock from './clock'
import {
  activePlanId,
  dropOp,
  emptyReading,
  mergeServer,
  parseReading,
  pushRecent,
  readChapter,
  setHighlight,
  setNote,
  setTextSize,
  settleOp,
  startPlan,
  viewOf,
  type Base,
  type ReadingState,
  type ReadResult,
  type TextSize,
} from './reading-state'
import { readSaved, writeSaved } from './quest-store'

const storageKey = (userId: string) => `reading:v1:${userId}`

let boundUser: string | null = null
let state: ReadingState = emptyReading()
const listeners = new Set<() => void>()

function commit(next: ReadingState) {
  if (next === state) return
  state = next
  if (boundUser) writeSaved(storageKey(boundUser), JSON.stringify(state))
  listeners.forEach((l) => l())
}

/** Loads (or clears, for null) the signed-in user's saved state. Silent and idempotent; call `notifyReading()` from an effect after. */
export function bindReadingStore(userId: string | null) {
  if (userId === boundUser) return
  boundUser = userId
  failed = false
  state = userId ? parseReading(readSaved(storageKey(userId))) : emptyReading()
}

let failed = false
let pull: () => void = () => undefined
/** `waiting`: not known yet. `failed`: the last try to find out did not get through. `known`: show it, even when it is empty. */
export type ReadingStatus = 'waiting' | 'failed' | 'known'
export const getReadingStatus = (): ReadingStatus =>
  state.known || activePlanId(viewOf(state)) ? 'known' : failed ? 'failed' : 'waiting'
export function setReadingFailed(next: boolean) {
  if (next === failed) return
  failed = next
  notifyReading()
}
/** Asks the server again (the sync hook says how). */
export const retryReading = () => {
  setReadingFailed(false)
  pull()
}
export const onRetryReading = (f: () => void) => {
  pull = f
}

/** The user whose state is loaded, so async work can tell when the account changed under it. */
export const getBoundReadingUser = () => boundUser
export const notifyReading = () => listeners.forEach((l) => l())
export const getReadingState = () => state

export function subscribeReading(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const startReadingPlan = (planId: string, now = clock.now()) =>
  commit(startPlan(state, planId, now))

/** The user finished a chapter (hooks/use-passage-read.ts says when). Returns what happened so the screen can react (Today goal, quests). */
export function finishReading(book: string, chapter: number, now = clock.now()): ReadResult {
  const r = readChapter(state, book, chapter, now)
  commit(r.state)
  return r
}

export const openedChapter = (book: string, chapter: number) =>
  commit(pushRecent(state, book, chapter))
/** One verse or several: saved and told once. */
export const highlightVerse = (
  book: string,
  chapter: number,
  verses: number | readonly number[],
  color: string | null,
  at?: number,
) => commit([verses].flat().reduce((s, v) => setHighlight(s, book, chapter, v, color, at), state))
export const noteVerse = (
  book: string,
  chapter: number,
  verses: number | readonly number[],
  body: string,
  at?: number,
) => commit([verses].flat().reduce((s, v) => setNote(s, book, chapter, v, body, at), state))
export const chooseTextSize = (size: TextSize) => commit(setTextSize(state, size))

let settledCount = 0
/** How many ops have settled so far: a pull that started before the latest one must not replace the base (it may predate it). */
export const getSettledCount = () => settledCount
export function settleReadingOp(id: string) {
  settledCount++
  commit(settleOp(state, id))
}
export const dropReadingOp = (id: string) => commit(dropOp(state, id))
export const applyServerReading = (base: Base) => commit(mergeServer(state, base))
