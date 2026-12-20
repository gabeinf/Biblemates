import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockSaved = new Map<string, string>()
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockSaved.get(k) ?? null,
  setItem: (k: string, v: string) => void mockSaved.set(k, v),
}))

import {
  applyServerSessions,
  bindSessionStore,
  completeSession,
  forgetProgress,
  getSessionState,
  leaveSession,
  refreshSessions,
  settlePendingSave,
  settlePendingSession,
  subscribeSessions,
} from './session-store'

const noon = new Date(2026, 11, 19, 12)

beforeEach(() => {
  mockSaved.clear()
  bindSessionStore(null)
  bindSessionStore('u1', noon)
})

describe('session store', () => {
  it('survives a relaunch: finished sessions, Resume points and unsent work are all still there', () => {
    leaveSession('pray', 1, { who: 'Rachel' }, noon)
    completeSession('q1', {}, noon)
    expect(mockSaved.size).toBe(1)
    bindSessionStore(null) // relaunch
    expect(getSessionState().done).toEqual([])
    bindSessionStore('u1', noon)
    expect(getSessionState().done).toEqual(['q1'])
    expect(getSessionState().progress.pray).toEqual({ step: 1, ctx: { who: 'Rachel' } })
    expect(getSessionState().pending).toHaveLength(1) // still unsent, so still queued
  })

  it('replays an offline completion after a relaunch exactly once', () => {
    completeSession('love', { act: 'Help' }, noon)
    bindSessionStore(null)
    bindSessionStore('u1', noon)
    const p = getSessionState().pending[0]
    expect(p).toEqual({ day: '2026-12-19', id: 'love', ctx: { act: 'Help' } })
    expect(completeSession('love', { act: 'Help' }, noon).completed).toBe(false) // the user taps again after relaunch
    settlePendingSession(p)
    expect(getSessionState().pending).toEqual([])
    expect(getSessionState().done).toEqual(['love'])
  })

  it('records two sessions finishing at once, each exactly once', () => {
    const results = [
      completeSession('q1', {}, noon),
      completeSession('q2', {}, noon),
      completeSession('q1', {}, noon),
      completeSession('q2', {}, noon),
    ]
    expect(results.map((r) => r.completed)).toEqual([true, true, false, false])
    expect(results.map((r) => r.first)).toEqual([true, false, false, false])
    expect(getSessionState().done).toEqual(['q1', 'q2'])
    expect(getSessionState().pending.map((p) => p.id)).toEqual(['q1', 'q2'])
  })

  it('keeps each account’s day separate', () => {
    completeSession('q1', {}, noon)
    bindSessionStore('u2', noon)
    expect(getSessionState().done).toEqual([])
    bindSessionStore('u1', noon)
    expect(getSessionState().done).toEqual(['q1'])
  })

  it('loses the Resume point at local midnight, even when the app stays open', () => {
    leaveSession('read', 2, {}, noon)
    refreshSessions(new Date(2026, 11, 19, 23, 59))
    expect(getSessionState().progress.read).toBeDefined()
    refreshSessions(new Date(2026, 11, 20, 0, 1))
    expect(getSessionState().progress.read).toBeUndefined()
  })

  it('notifies subscribers and lets go of Resume points and sent saves', () => {
    const seen = jest.fn()
    const off = subscribeSessions(seen)
    leaveSession('q3', 1, { things: ['Rest'] }, noon)
    expect(seen).toHaveBeenCalledTimes(1)
    settlePendingSave(getSessionState().saves[0])
    expect(getSessionState().saves).toEqual([])
    forgetProgress('q3')
    expect(getSessionState().progress.q3).toBeUndefined()
    applyServerSessions({ day: '2026-12-19', done: ['love'], progress: [] })
    expect(getSessionState().done).toEqual(['love'])
    off()
    leaveSession('q3', 1, {}, noon)
    expect(seen).toHaveBeenCalledTimes(4)
  })
})
