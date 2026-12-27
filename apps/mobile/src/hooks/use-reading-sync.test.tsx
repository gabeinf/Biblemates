import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import { emptyBase } from '../lib/reading-state'
import {
  bindReadingStore,
  finishReading,
  getReadingState,
  highlightVerse,
} from '../lib/reading-store'

let mockAppState: (s: string) => void = () => undefined
jest.mock('react-native/Libraries/AppState/AppState', () => ({
  __esModule: true,
  default: {
    addEventListener: (_: string, cb: (s: string) => void) => (
      (mockAppState = cb),
      { remove: () => undefined }
    ),
  },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
const mockInvalidate = jest.fn<(f: unknown) => Promise<void>>().mockResolvedValue(undefined)
const mockClient = { invalidateQueries: (f: unknown) => mockInvalidate(f) } // one client, like the real provider: a new one per render would re-run every effect
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => mockClient }))
jest.mock('./queries', () => ({ qk: { seeds: ['seeds'] } }))
const mockSend = jest.fn<(op: { t: string }) => Promise<void>>()
const mockFetch = jest.fn<() => Promise<ReturnType<typeof emptyBase>>>()
jest.mock('../services/reading', () => ({
  sendOp: (op: { t: string }) => mockSend(op),
  fetchReadingServer: () => mockFetch(),
  isPermanentReadingError: (e: unknown) =>
    e instanceof Error && /bad day|bad plan day/.test(e.message),
}))

const mockPlans = jest.fn<() => Promise<unknown[] | null>>()
jest.mock('../services/content', () => ({ fetchPlans: () => mockPlans() }))

import { getPlan } from '../lib/plans'
import { todaysReading } from '../lib/reading-state'
import { useReadingSync } from './use-reading-sync'

const NOW = new Date(2026, 11, 14, 9)

beforeEach(() => {
  jest.clearAllMocks()
  mockFetch.mockResolvedValue(emptyBase())
  mockPlans.mockResolvedValue(null)
  bindReadingStore(null)
  bindReadingStore('u1')
})
describe('useReadingSync', () => {
  it('sends a reading, refreshes the balance and streak, then settles it', async () => {
    mockSend.mockResolvedValue(undefined)
    finishReading('JHN', 3, NOW)
    await renderHook(() => useReadingSync('u1'))
    await waitFor(() => expect(getReadingState().outbox).toEqual([]))
    expect(mockSend).toHaveBeenCalledTimes(1)
    expect(mockInvalidate).toHaveBeenCalledTimes(2) // seeds + streak
    expect(getReadingState().base.chapters).toBe(1)
  })

  it('keeps a reading while offline, retries later and sends it exactly once more', async () => {
    mockSend.mockRejectedValueOnce(new Error('Network request failed')).mockResolvedValue(undefined)
    finishReading('JHN', 3, NOW)
    await renderHook(() => useReadingSync('u1'))
    await waitFor(() => expect(mockSend).toHaveBeenCalledTimes(1))
    expect(getReadingState().outbox).toHaveLength(1) // still queued, still counted as pending seeds
    await act(async () => mockAppState('active')) // the app comes back to the foreground: the same flush the 30 s retry runs
    await waitFor(() => expect(getReadingState().outbox).toEqual([]))
    expect(mockSend).toHaveBeenCalledTimes(2)
  })

  it('drops an op the server refuses for good, and carries on with the next one', async () => {
    mockSend.mockRejectedValueOnce(new Error('bad plan day')).mockResolvedValue(undefined)
    finishReading('JHN', 3, NOW)
    highlightVerse('JHN', 3, 16, '#FFE9A8')
    await renderHook(() => useReadingSync('u1'))
    await waitFor(() => expect(getReadingState().outbox).toEqual([]))
    expect(mockSend.mock.calls.map((c) => c[0].t)).toEqual(['read', 'hl'])
    expect(getReadingState().base.chapters).toBe(0) // the refused reading never reached the base
  })

  it('rolls back a highlight the server refuses, and says so', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    mockSend.mockRejectedValue(new Error('bad day'))
    highlightVerse('JHN', 3, 16, '#FFE9A8')
    await renderHook(() => useReadingSync('u1'))
    await waitFor(() => expect(getReadingState().outbox).toEqual([]))
    expect(getReadingState().base.highlights).toEqual({})
    expect(alert).toHaveBeenCalledWith('Highlight not saved', 'Tap the color again to retry.')
  })

  it('pulls the server state and replays what is still unsent on top', async () => {
    mockSend.mockRejectedValue(new Error('Network request failed')) // stay offline for sends
    highlightVerse('PSA', 23, 4, '#CDE7FA')
    mockFetch.mockResolvedValue({
      ...emptyBase(),
      chapters: 9,
      highlights: { 'GEN:1:1': '#D6F0C2' },
    })
    await renderHook(() => useReadingSync('u1'))
    await waitFor(() => expect(getReadingState().base.chapters).toBe(9))
    expect(getReadingState().outbox).toHaveLength(1)
  })

  it('does not let a pull that started before an op settled replace the base', async () => {
    let release: (b: ReturnType<typeof emptyBase>) => void = () => undefined
    mockFetch.mockReturnValueOnce(new Promise((r) => (release = r))) // the first pull hangs
    mockFetch.mockResolvedValue(emptyBase())
    mockSend.mockResolvedValue(undefined)
    await renderHook(() => useReadingSync('u1'))
    await act(async () => {
      highlightVerse('PSA', 23, 4, '#CDE7FA') // sent and settled while the pull is in flight
    })
    await waitFor(() =>
      expect(getReadingState().base.highlights).toEqual({ 'PSA:23:4': '#CDE7FA' }),
    )
    await act(async () => release(emptyBase())) // the stale rows arrive without it
    expect(getReadingState().base.highlights).toEqual({ 'PSA:23:4': '#CDE7FA' })
  })

  it('knows the server’s plans before my progress in them, so a new plan never looks like none', async () => {
    const days = [{ day_number: 1, book_id: 'RUT', chapter: 1 }]
    mockPlans.mockResolvedValue([{ id: 'ruth-1', title: 'Ruth', days }])
    const plans = { 'ruth-1': { active: true, startedOn: '2026-12-14', completed: [] } }
    mockFetch.mockResolvedValue({ ...emptyBase(), plans })
    await renderHook(() => useReadingSync('u1'))
    await waitFor(() => expect(getReadingState().known).toBe(true))
    expect(getPlan('ruth-1')?.title).toBe('Ruth')
    expect(todaysReading(getReadingState().base, NOW)?.passage?.bookId).toBe('RUT')
  })

  it('takes my progress without an answer about the plans, unless it is in one this phone does not know', async () => {
    const plans = (id: string) => ({
      [id]: { active: true, startedOn: '2026-12-14', completed: [1] },
    })
    mockPlans.mockRejectedValue(new Error('Network request failed'))
    mockFetch.mockResolvedValue({ ...emptyBase(), plans: plans('psalms-30') })
    const { unmount } = await renderHook(() => useReadingSync('u1'))
    await waitFor(() => expect(getReadingState().base.plans).toEqual(plans('psalms-30')))
    await unmount()
    mockFetch.mockResolvedValue({ ...emptyBase(), plans: plans('unheard-of') })
    await renderHook(() => useReadingSync('u1'))
    await act(async () => {})
    expect(getReadingState().base.plans).toEqual(plans('psalms-30'))
  })

  it('does nothing without a signed-in user', async () => {
    bindReadingStore(null)
    await renderHook(() => useReadingSync(null))
    await act(async () => {})
    expect(mockSend).not.toHaveBeenCalled()
    expect(mockFetch).not.toHaveBeenCalled()
  })
})
