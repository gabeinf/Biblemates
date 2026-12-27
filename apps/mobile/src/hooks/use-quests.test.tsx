import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { addEventListener: () => ({ remove: () => undefined }) },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
const mockClaim = jest.fn<(day: string, tier: number, done: number) => Promise<number>>()
const mockOpened = jest.fn<(day: string) => Promise<number[]>>()
jest.mock('../services/quests', () => ({
  fetchOpenedCrates: (d: string) => mockOpened(d),
  claimQuestCrate: (d: string, t: number, n: number) => mockClaim(d, t, n),
  isPermanentClaimError: (e: unknown) =>
    e instanceof Error && /bad day|crate not ready/.test(e.message),
}))
const mockContent = jest.fn<() => Promise<unknown>>()
jest.mock('../services/content', () => ({ fetchContent: () => mockContent() }))
jest.mock('./queries', () => ({ qk: { seeds: ['seeds'] } }))

import { classicContent } from '../../jest.content'
import {
  bindQuestStore,
  completeDaily,
  getContent,
  getQuestState,
  openCrate,
} from '../lib/quest-store'
import { useQuestSync } from './use-quests'

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
)

/** Two quests done and the first crate opened for user u1, so one claim is pending. */
function openFirstCrate() {
  completeDaily('read-luke-2')
  completeDaily('answer-question')
  expect(openCrate(0)).toBe(true)
}

beforeEach(() => {
  jest.clearAllMocks()
  mockOpened.mockResolvedValue([])
  mockContent.mockResolvedValue({ daily: [], weekly: [] })
  jest.useFakeTimers()
  bindQuestStore(null)
  bindQuestStore('u1')
})
afterEach(() => {
  jest.useRealTimers()
})

describe('useQuestSync', () => {
  it('puts what is scheduled in place, and keeps what it has when the server cannot be asked', async () => {
    mockContent.mockResolvedValue(classicContent())
    const h = await renderHook(() => useQuestSync('u1'), { wrapper })
    await act(async () => jest.advanceTimersByTimeAsync(10))
    expect(Object.keys(getContent().daily)).toHaveLength(1)
    await h.unmount()
    mockContent.mockRejectedValue(new Error('Network request failed'))
    await renderHook(() => useQuestSync('u1'), { wrapper })
    await act(async () => jest.advanceTimersByTimeAsync(10))
    expect(Object.keys(getContent().daily)).toHaveLength(1)
  })

  it('does not offer a crate that another phone opened', async () => {
    mockOpened.mockResolvedValue([0])
    completeDaily('read-luke-2')
    completeDaily('answer-question')
    await renderHook(() => useQuestSync('u1'), { wrapper })
    await act(async () => undefined)
    expect(openCrate(0)).toBe(false)
    expect(mockClaim).not.toHaveBeenCalled()
  })

  it('keeps what this phone knows when the server cannot be asked', async () => {
    mockOpened.mockRejectedValue(new Error('Network request failed'))
    openFirstCrate()
    mockClaim.mockResolvedValue(10)
    await renderHook(() => useQuestSync('u1'), { wrapper })
    await act(async () => undefined)
    expect(getQuestState().claimed).toEqual([0])
  })

  it('pays a pending crate and clears it', async () => {
    mockClaim.mockResolvedValue(10)
    openFirstCrate()
    await renderHook(() => useQuestSync('u1'), { wrapper })
    await act(async () => undefined)
    expect(mockClaim).toHaveBeenCalledTimes(1)
    expect(mockClaim.mock.calls[0][1]).toBe(0)
    expect(getQuestState().pending).toEqual([])
    expect(getQuestState().claimed).toEqual([0]) // still opened: it never becomes claimable again
  })

  it('keeps the claim when offline and pays it on the next retry', async () => {
    mockClaim.mockRejectedValueOnce(new Error('Network request failed')).mockResolvedValue(10)
    openFirstCrate()
    await renderHook(() => useQuestSync('u1'), { wrapper })
    await act(async () => undefined)
    expect(getQuestState().pending).toHaveLength(1)
    await act(async () => jest.advanceTimersByTime(30_000))
    expect(mockClaim).toHaveBeenCalledTimes(2)
    expect(getQuestState().pending).toEqual([])
  })

  it('drops a claim the server will never accept', async () => {
    mockClaim.mockRejectedValue(new Error('bad day'))
    openFirstCrate()
    await renderHook(() => useQuestSync('u1'), { wrapper })
    await act(async () => undefined)
    expect(getQuestState().pending).toEqual([])
  })

  it('pays a crate opened while another claim is in flight in the same pass', async () => {
    let release: () => void = () => undefined
    mockClaim
      .mockImplementationOnce(() => new Promise<number>((r) => (release = () => r(10))))
      .mockResolvedValue(20)
    openFirstCrate()
    await renderHook(() => useQuestSync('u1'), { wrapper })
    await act(async () => undefined)
    completeDaily('memorize-verse')
    completeDaily('practice-gratitude')
    await act(async () => void openCrate(1)) // opened while crate 0 is still in flight
    await act(async () => release())
    expect(mockClaim).toHaveBeenCalledTimes(2)
    expect(getQuestState().pending).toEqual([])
  })

  it('leaves the pending claim alone when the account changes mid-flight', async () => {
    let release: () => void = () => undefined
    mockClaim.mockImplementationOnce(() => new Promise<number>((r) => (release = () => r(10))))
    openFirstCrate()
    await renderHook(() => useQuestSync('u1'), { wrapper })
    await act(async () => undefined)
    bindQuestStore('u2') // someone else signs in while the request is out
    openFirstCrate()
    await act(async () => release())
    expect(getQuestState().pending).toHaveLength(1) // u2's own claim was not settled by u1's response
  })
})
