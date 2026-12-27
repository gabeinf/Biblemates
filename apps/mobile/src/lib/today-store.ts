/**
 * The device's Today state: one record per signed-in user, persisted so goals and the heart weather survive a relaunch
 * and work offline. Same shape as quest-store.ts: pure rules in today-goals.ts, then `commit` saves and notifies.
 */
import * as clock from './clock'
import {
  chooseWeather,
  completeGoal,
  emptyToday,
  markDone,
  mergeServer,
  parseToday,
  readCompletes,
  rollbackGoal,
  rolloverToday,
  settleGoal,
  settleWeather,
  type GoalKey,
  type PendingGoal,
  type PendingWeather,
  type TodayState,
} from './today-goals'
import { readSaved, writeSaved } from './quest-store'

const storageKey = (userId: string) => `today:v1:${userId}`

let boundUser: string | null = null
let state: TodayState = emptyToday(clock.now())
const listeners = new Set<() => void>()

function commit(next: TodayState) {
  if (next === state) return
  state = next
  if (boundUser) writeSaved(storageKey(boundUser), JSON.stringify(state))
  listeners.forEach((l) => l())
}

/** Loads (or clears, for null) the signed-in user's saved day. Silent and idempotent; call `notifyToday()` from an effect after. */
export function bindTodayStore(userId: string | null, now = clock.now()) {
  if (userId === boundUser) return
  boundUser = userId
  state = userId ? parseToday(readSaved(storageKey(userId)), now) : emptyToday(now)
}

/** The user whose day is loaded, so async work can tell when the account changed under it. */
export const getBoundTodayUser = () => boundUser
export const notifyToday = () => listeners.forEach((l) => l())
export const getTodayState = () => state

export function subscribeToday(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Applies the midnight reset. Call when the app returns to the foreground and at midnight. */
export const refreshToday = (now = clock.now()) => commit(rolloverToday(state, now))

/** Finishes a goal. True only the first time that day (a tap on a done goal is a no-op). */
export function completeTodayGoal(key: GoalKey, now = clock.now()): boolean {
  const r = completeGoal(state, key, now)
  commit(r.state)
  return r.completed
}

/** Checks a goal off on this device without telling the server (see `markDone`). */
export const markGoalDone = (key: GoalKey, now = clock.now()) => commit(markDone(state, key, now))

export const pickWeather = (weather: number, now = clock.now()) => commit(chooseWeather(state, weather, now))
export const settlePendingGoal = (g: PendingGoal) => commit(settleGoal(state, g))
export const rollbackPendingGoal = (g: PendingGoal) => commit(rollbackGoal(state, g))
export const settlePendingWeather = (w: PendingWeather) => commit(settleWeather(state, w))
export const applyServerToday = (server: Parameters<typeof mergeServer>[1]) =>
  commit(mergeServer(state, server))

/** Which study reading finishes the read goal. Set by the Today screen from the circle's current study day. */
export function setReadTarget(target: TodayState['readTarget']) {
  const cur = state.readTarget
  if (cur?.book_id === target?.book_id && cur?.chapter === target?.chapter) return
  commit({ ...state, readTarget: target })
}

/** The Bible reader showed a chapter: finish the read goal if this is today's reading. */
export function chapterRead(bookId: string, chapter: number, now = clock.now()): boolean {
  return readCompletes(state, bookId, chapter) ? completeTodayGoal('read', now) : false
}
