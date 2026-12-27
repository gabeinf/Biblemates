/**
 * The device's guided-session state: one record per signed-in user, persisted so Resume points and finished sessions
 * survive a relaunch and work offline. Same shape as today-store.ts: pure rules in session-state.ts, then `commit`
 * saves and notifies.
 */
import * as clock from './clock'
import { readSaved, writeSaved } from './quest-store'
import {
  clearProgress,
  emptySessions,
  finishSession,
  mergeServerSessions,
  parseSessions,
  rollbackSession,
  rolloverSessions,
  saveProgress,
  settleSave,
  settleSession,
  type Finish,
  type PendingSave,
  type PendingSession,
  type SessionState,
} from './session-state'
import type { Ctx, SessionId } from './session-scripts'

const storageKey = (userId: string) => `sessions:v1:${userId}`

let boundUser: string | null = null
let state: SessionState = emptySessions(clock.now())
const listeners = new Set<() => void>()

function commit(next: SessionState) {
  if (next === state) return
  state = next
  if (boundUser) writeSaved(storageKey(boundUser), JSON.stringify(state))
  listeners.forEach((l) => l())
}

/** Loads (or clears, for null) the signed-in user's saved sessions. Silent and idempotent; call `notifySessions()` from an effect after. */
export function bindSessionStore(userId: string | null, now = clock.now()) {
  if (userId === boundUser) return
  boundUser = userId
  state = userId ? parseSessions(readSaved(storageKey(userId)), now) : emptySessions(now)
}

/** The user whose sessions are loaded, so async work can tell when the account changed under it. */
export const getBoundSessionUser = () => boundUser
export const notifySessions = () => listeners.forEach((l) => l())
export const getSessionState = () => state

export function subscribeSessions(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Applies the midnight reset. Call when the app returns to the foreground and at midnight. */
export const refreshSessions = (now = clock.now()) => commit(rolloverSessions(state, now))

/** The user left a session mid-way. */
export const leaveSession = (id: SessionId, step: number, ctx: Ctx, now = clock.now()) =>
  commit(saveProgress(state, id, step, ctx, now))

export const forgetProgress = (id: SessionId) => commit(clearProgress(state, id))

/** Finishes a session. `completed` is true only the first time that day, so a double tap or a replay is a no-op. */
export function completeSession(id: SessionId, ctx: Ctx, now = clock.now()): Finish {
  const r = finishSession(state, id, ctx, now)
  commit(r.state)
  return r
}

/** Finished after midnight: queued for the day it was begun on. The server counts a session once a day, so a repeat is harmless. */
export const finishLate = (id: SessionId, ctx: Ctx, day: string) =>
  commit({ ...state, pending: [...state.pending, { day, id, ctx }] })

export const settlePendingSession = (p: PendingSession) => commit(settleSession(state, p))
export const rollbackPendingSession = (p: PendingSession) => commit(rollbackSession(state, p))
export const settlePendingSave = (p: PendingSave) => commit(settleSave(state, p))
export const applyServerSessions = (server: Parameters<typeof mergeServerSessions>[1]) =>
  commit(mergeServerSessions(state, server))
