import type { ReactNode } from 'react'
import { AppState, type AppStateStatus } from 'react-native'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import { bindMinutes, readerMoved } from '../lib/reading-minutes'
import { setGiftsOn } from '../lib/rewards'
import { useReadingMinutes } from './use-reading-minutes'

let mockPath = '/reader'
let mockParams = { book: 'JHN', chapter: '3' }
let mockOnline = true
const mockSend = jest.fn<(day: string, spans: [number, number][]) => Promise<number>>()
jest.mock('expo-router', () => ({
  usePathname: () => mockPath,
  useGlobalSearchParams: () => mockParams,
}))
jest.mock('../lib/online', () => ({ useIsOnline: () => mockOnline }))
jest.mock('../services/rewards', () => ({
  sendReading: (d: string, s: [number, number][]) => mockSend(d, s),
}))
jest.mock('./queries', () => ({ qk: { seeds: ['seeds'] } }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))

let app: (s: AppStateStatus) => void
const qc = new QueryClient()
const heard = jest.spyOn(qc, 'invalidateQueries')
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
)
const start = () => renderHook(() => useReadingMinutes('u1'), { wrapper })
const wait = (s: number) => act(async () => void (await jest.advanceTimersByTimeAsync(s * 1000)))
/** Seconds sent, over all calls. */
const secs = () =>
  Math.round(mockSend.mock.calls.flatMap(([, s]) => s).reduce((n, [a, b]) => n + a - b, 0))

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) })
  mockSend.mockReset()
  mockSend.mockResolvedValue(0)
  heard.mockClear()
  mockPath = '/reader'
  mockParams = { book: 'JHN', chapter: '3' }
  mockOnline = true
  bindMinutes(null)
  readerMoved(-Infinity)
  setGiftsOn(true)
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, f) => {
    app = f as typeof app
    return { remove: () => undefined } as never
  })
})
afterEach(() => {
  setGiftsOn(false)
  jest.useRealTimers()
})

describe('useReadingMinutes', () => {
  it('ticks every 30 seconds while the reader is in front, and hears of a seed', async () => {
    await start()
    await wait(29)
    expect(mockSend).not.toHaveBeenCalled()
    await wait(1)
    expect(mockSend.mock.calls).toEqual([['2026-12-24', [[30, 0]]]])
    expect(heard).not.toHaveBeenCalled()
    mockSend.mockResolvedValue(1)
    await wait(30)
    expect(heard).toHaveBeenCalledWith({ queryKey: ['seeds'] })
  })

  it('stops after two minutes without a touch, and a touch or a new chapter starts it again', async () => {
    const hook = await start()
    await wait(300)
    expect(secs()).toBe(120)
    readerMoved()
    await wait(60)
    expect(secs()).toBe(180)
    await wait(300)
    const before = secs()
    mockParams = { book: 'JHN', chapter: '4' }
    await hook.rerender(undefined)
    await wait(60)
    expect(secs()).toBe(before + 60)
  })

  it('counts nothing on another screen or in the background, and the part of a tick on leaving', async () => {
    const hook = await start()
    await wait(10)
    await act(async () => app('background'))
    expect(secs()).toBe(10)
    await wait(300)
    expect(secs()).toBe(10)
    await act(async () => app('active'))
    readerMoved()
    await wait(20)
    mockPath = '/study'
    await hook.rerender(undefined)
    await wait(300)
    expect(secs()).toBe(30)
  })

  it('keeps the time while offline, and sends it when the connection is back, also outside the reader', async () => {
    mockSend.mockRejectedValue(new Error('Network request failed'))
    const hook = await start()
    await wait(60)
    mockPath = '/study'
    mockOnline = false
    await hook.rerender(undefined)
    await wait(600)
    mockSend.mockReset()
    mockSend.mockResolvedValue(1)
    mockOnline = true
    await hook.rerender(undefined)
    await wait(0)
    expect(mockSend.mock.calls).toEqual([['2026-12-24', [[660, 600]]]])
  })

  it('asks nothing of a server without gifts', async () => {
    setGiftsOn(false)
    await start()
    await wait(120)
    expect(mockSend).not.toHaveBeenCalled()
    await act(async () => setGiftsOn(true)) // the migration is there: what was read counts
    expect(secs()).toBe(120)
  })
})
