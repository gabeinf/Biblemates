import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { addEventListener: () => ({ remove: () => undefined }) },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/ui/haptics', () => ({ haptic: { success: () => undefined } }))
type Id = 'read' | 'pray' | 'love' | 'q0' | 'q1' | 'q2' | 'q3' | 'qc'
const mockComplete =
  jest.fn<(day: string, id: Id, ctx: object) => Promise<{ inserted: boolean; seeds: number }>>()
const mockSave = jest.fn<(day: string, id: Id, step: number, ctx: object) => Promise<void>>()
const mockFetch =
  jest.fn<
    (
      day: string,
    ) => Promise<{
      day: string
      done: string[]
      progress: { id: string; step: number; ctx: object }[]
    }>
  >()
jest.mock('../services/sessions', () => ({
  completeGuidedSession: (d: string, i: Id, c: object) => mockComplete(d, i, c),
  saveSessionProgress: (d: string, i: Id, s: number, c: object) => mockSave(d, i, s, c),
  fetchSessionsServer: (d: string) => mockFetch(d),
  isPermanentSessionError: (e: unknown) =>
    e instanceof Error && /bad day|bad session|bad step/.test(e.message),
}))
jest.mock('./queries', () => ({ qk: { seeds: ['seeds'], streak: (u: string) => ['streak', u] } }))

import {
  bindSessionStore,
  completeSession,
  getSessionState,
  leaveSession,
} from '../lib/session-store'
import { dayKey } from '../lib/quests'
import { useSessionSync } from './use-session-sync'

const today = dayKey(new Date())
const qc = new QueryClient()
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
)
const settle = async () => {
  for (let i = 0; i < 5; i++) await act(async () => undefined)
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  mockSave.mockResolvedValue(undefined)
  mockFetch.mockRejectedValue(new Error('offline'))
  bindSessionStore(null)
  bindSessionStore('u1')
})
afterEach(() => {
  jest.useRealTimers()
})

describe('useSessionSync', () => {
  it('sends a finished session once and clears it, leaving it done (double tap, then relaunch)', async () => {
    mockComplete.mockResolvedValue({ inserted: true, seeds: 5 })
    completeSession('pray', { who: 'Rachel', whoId: 'u2' })
    completeSession('pray', { who: 'Rachel', whoId: 'u2' }) // double tap: one pending entry
    await renderHook(() => useSessionSync('u1'), { wrapper })
    await settle()
    expect(mockComplete).toHaveBeenCalledTimes(1)
    expect(mockComplete).toHaveBeenCalledWith(today, 'pray', { who: 'Rachel', whoId: 'u2' })
    expect(getSessionState()).toMatchObject({ pending: [], done: ['pray'] })
  })

  it('keeps it when offline and replays it on the next retry, paying once', async () => {
    mockComplete
      .mockRejectedValueOnce(new Error('Network request failed'))
      .mockResolvedValue({ inserted: true, seeds: 5 })
    completeSession('love', {})
    await renderHook(() => useSessionSync('u1'), { wrapper })
    await settle()
    expect(getSessionState().pending).toHaveLength(1)
    expect(getSessionState().done).toEqual(['love']) // still shown done while unsent
    await act(async () => jest.advanceTimersByTime(30_000))
    expect(mockComplete).toHaveBeenCalledTimes(2)
    expect(getSessionState().pending).toEqual([])
  })

  it('treats "already done" (another device got there first) as settled, not as an error', async () => {
    mockComplete.mockResolvedValue({ inserted: false, seeds: 0 })
    completeSession('q1', {})
    await renderHook(() => useSessionSync('u1'), { wrapper })
    await settle()
    expect(getSessionState()).toMatchObject({ pending: [], done: ['q1'] })
  })

  it('keeps retrying while the server is not migrated yet instead of dropping the session', async () => {
    mockComplete.mockRejectedValue(
      new Error('Could not find the function public.complete_guided_session'),
    )
    completeSession('q2', {})
    await renderHook(() => useSessionSync('u1'), { wrapper })
    await settle()
    expect(getSessionState().pending).toHaveLength(1)
    expect(getSessionState().done).toEqual(['q2'])
  })

  it('rolls back a session the server refuses for good', async () => {
    mockComplete.mockRejectedValue(new Error('bad day'))
    completeSession('q2', {})
    await renderHook(() => useSessionSync('u1'), { wrapper })
    await settle()
    expect(getSessionState()).toMatchObject({ pending: [], done: [] })
  })

  it('sends two sessions finished together, each once, in order', async () => {
    mockComplete.mockResolvedValue({ inserted: true, seeds: 5 })
    completeSession('q1', {})
    completeSession('q3', {})
    await renderHook(() => useSessionSync('u1'), { wrapper })
    await settle()
    expect(mockComplete.mock.calls.map((c) => c[1])).toEqual(['q1', 'q3'])
    expect(getSessionState().pending).toEqual([])
  })

  it('sends the latest Resume point, and skips one for a session that has since finished', async () => {
    mockComplete.mockResolvedValue({ inserted: true, seeds: 5 })
    leaveSession('pray', 1, { who: 'A' })
    leaveSession('pray', 2, { who: 'B' }) // replaces the unsent first save
    leaveSession('q3', 1, {})
    await renderHook(() => useSessionSync('u1'), { wrapper })
    await settle()
    expect(mockSave.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      ['pray', 2],
      ['q3', 1],
    ])
    expect(getSessionState().saves).toEqual([])
    mockSave.mockClear()
    leaveSession('love', 1, {})
    completeSession('love', {})
    await act(async () => jest.advanceTimersByTime(30_000))
    expect(mockSave).not.toHaveBeenCalled()
  })

  it('pulls what another device did, but never before sending its own work', async () => {
    mockComplete.mockResolvedValue({ inserted: true, seeds: 5 })
    mockFetch.mockResolvedValue({
      day: today,
      done: ['love'],
      progress: [{ id: 'pray', step: 1, ctx: { who: 'Gideon' } }],
    })
    completeSession('q1', {})
    await renderHook(() => useSessionSync('u1'), { wrapper })
    await settle()
    expect(mockComplete.mock.invocationCallOrder[0]).toBeLessThan(
      mockFetch.mock.invocationCallOrder[0],
    )
    expect(getSessionState().done).toEqual(['q1', 'love'])
    expect(getSessionState().progress.pray).toEqual({ step: 1, ctx: { who: 'Gideon' } })
  })

  it('does nothing without a user', async () => {
    bindSessionStore(null)
    await renderHook(() => useSessionSync(null), { wrapper })
    await settle()
    expect(mockComplete).not.toHaveBeenCalled()
    expect(mockFetch).not.toHaveBeenCalled()
  })
})
