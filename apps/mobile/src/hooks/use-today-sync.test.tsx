import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { addEventListener: () => ({ remove: () => undefined }) },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
type Goal = 'read' | 'pray' | 'love'
const mockComplete = jest.fn<(day: string, goal: Goal) => Promise<number>>()
const mockWeather = jest.fn<(day: string, weather: number) => Promise<void>>()
const mockFetch = jest.fn<(day: string) => Promise<{ day: string; done: string[]; weather: number | null }>>()
jest.mock('../services/today', () => ({
  completeDailyGoal: (d: string, g: Goal) => mockComplete(d, g),
  saveHeartWeather: (d: string, w: number) => mockWeather(d, w),
  fetchTodayServer: (d: string) => mockFetch(d),
  isPermanentGoalError: (e: unknown) => e instanceof Error && /bad day|bad goal|bad weather/.test(e.message),
}))
jest.mock('./queries', () => ({ qk: { seeds: ['seeds'], streak: (u: string) => ['streak', u] } }))

import { bindTodayStore, completeTodayGoal, getTodayState, pickWeather } from '../lib/today-store'
import { dayKey } from '../lib/quests'
import { useTodaySync } from './use-today-sync'

const today = dayKey(new Date())
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
)

/** Lets the flush -> pull chain (several awaited promises) finish. */
const settle = async () => {
  for (let i = 0; i < 5; i++) await act(async () => undefined)
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  mockWeather.mockResolvedValue(undefined)
  mockFetch.mockRejectedValue(new Error('offline'))
  bindTodayStore(null)
  bindTodayStore('u1')
})
afterEach(() => {
  jest.useRealTimers()
})

describe('useTodaySync', () => {
  it('sends a finished goal once and clears it, leaving it done', async () => {
    mockComplete.mockResolvedValue(5)
    completeTodayGoal('pray')
    completeTodayGoal('pray') // double tap: no second pending entry
    await renderHook(() => useTodaySync('u1'), { wrapper })
    await settle()
    expect(mockComplete).toHaveBeenCalledTimes(1)
    expect(mockComplete).toHaveBeenCalledWith(today, 'pray')
    expect(getTodayState().pending).toEqual([])
    expect(getTodayState().done).toEqual(['pray'])
  })

  it('keeps the goal when offline and sends it on the next retry', async () => {
    mockComplete.mockRejectedValueOnce(new Error('Network request failed')).mockResolvedValue(5)
    completeTodayGoal('love')
    await renderHook(() => useTodaySync('u1'), { wrapper })
    await settle()
    expect(getTodayState().pending).toHaveLength(1)
    expect(getTodayState().done).toEqual(['love']) // still shown as done while unsent
    await act(async () => jest.advanceTimersByTime(30_000))
    expect(mockComplete).toHaveBeenCalledTimes(2)
    expect(getTodayState().pending).toEqual([])
  })

  it('keeps retrying while the server is not migrated yet instead of dropping the goal', async () => {
    mockComplete.mockRejectedValue(new Error('Could not find the function public.complete_daily_goal'))
    completeTodayGoal('read')
    await renderHook(() => useTodaySync('u1'), { wrapper })
    await settle()
    expect(getTodayState().pending).toHaveLength(1)
    expect(getTodayState().done).toEqual(['read'])
  })

  it('rolls back a goal the server refuses for good', async () => {
    mockComplete.mockRejectedValue(new Error('bad day'))
    completeTodayGoal('read')
    await renderHook(() => useTodaySync('u1'), { wrapper })
    await settle()
    expect(getTodayState().pending).toEqual([])
    expect(getTodayState().done).toEqual([])
  })

  it('sends the weather and settles it', async () => {
    pickWeather(3)
    await renderHook(() => useTodaySync('u1'), { wrapper })
    await settle()
    expect(mockWeather).toHaveBeenCalledWith(today, 3)
    expect(getTodayState().pendingWeather).toBeNull()
    expect(getTodayState().weather).toBe(3)
  })

  it('drops a weather the server refuses', async () => {
    mockWeather.mockRejectedValue(new Error('bad weather'))
    pickWeather(1)
    await renderHook(() => useTodaySync('u1'), { wrapper })
    await settle()
    expect(getTodayState().pendingWeather).toBeNull()
  })

  it('restores done goals and the weather from the server (reinstall, second device)', async () => {
    mockFetch.mockResolvedValue({ day: today, done: ['read', 'pray'], weather: 4 })
    await renderHook(() => useTodaySync('u1'), { wrapper })
    await settle()
    expect(getTodayState().done).toEqual(['read', 'pray'])
    expect(getTodayState().weather).toBe(4)
    expect(getTodayState().pending).toEqual([]) // restored goals are not sent again
    expect(mockComplete).not.toHaveBeenCalled()
  })

  it('leaves the pending goal alone when the account changes mid-flight', async () => {
    let release: () => void = () => undefined
    mockComplete.mockImplementationOnce(() => new Promise<number>((r) => (release = () => r(5))))
    completeTodayGoal('pray')
    await renderHook(() => useTodaySync('u1'), { wrapper })
    await settle()
    bindTodayStore('u2') // someone else signs in while the request is out
    completeTodayGoal('pray')
    await act(async () => release())
    expect(getTodayState().pending).toHaveLength(1) // u2's own completion was not settled by u1's response
    expect(getTodayState().done).toEqual(['pray'])
  })

  it('does not roll back the new account when the old account’s request is refused', async () => {
    let fail: () => void = () => undefined
    mockComplete.mockImplementationOnce(() => new Promise<number>((_, rej) => (fail = () => rej(new Error('bad day')))))
    completeTodayGoal('pray')
    await renderHook(() => useTodaySync('u1'), { wrapper })
    await settle()
    bindTodayStore('u2')
    completeTodayGoal('pray')
    await act(async () => fail())
    expect(getTodayState().done).toEqual(['pray'])
  })
})
