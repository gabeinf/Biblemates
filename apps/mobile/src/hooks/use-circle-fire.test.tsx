import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

let mockAppState: (s: string) => void = () => undefined
jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: {
    addEventListener: (_: string, cb: (s: string) => void) => {
      mockAppState = cb
      return { remove: () => undefined }
    },
  },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/ui/haptics', () => ({
  haptic: { success: () => undefined, tap: () => undefined },
}))
let mockUser = 'u1'
jest.mock('./use-auth-context', () => ({ useUserId: () => mockUser }))

const mockGet = jest.fn<(day: string) => Promise<unknown>>()
const mockLight = jest.fn<(day: string) => Promise<{ inserted: boolean }>>()
const mockBleat = jest.fn<(to: string, day: string) => Promise<{ inserted: boolean }>>()
const mockPray = jest.fn<(id: string) => Promise<{ inserted: boolean }>>()
const mockCheer = jest.fn<(id: string) => Promise<{ inserted: boolean }>>()
jest.mock('../services/circle-fire', () => ({
  getCircleTonight: (d: string) => mockGet(d),
  lightCircleFire: (d: string) => mockLight(d),
  bleatCircleMember: (t: string, d: string) => mockBleat(t, d),
  prayForRequest: (i: string) => mockPray(i),
  cheerPraise: (i: string) => mockCheer(i),
  isPermanentCircleError: (e: unknown) =>
    e instanceof Error && /not allowed|bad day|already lit/.test(e.message),
}))

import { bindQuestStore, getQuestState } from '../lib/quest-store'
import type { CircleTonight } from '../lib/circle-fire'
import { dayKey } from '../lib/quests'
import {
  circleKey,
  useAutoLightFire,
  useCircleFire,
  useCircleTonight,
  useLocalDay,
  useTonightEarly,
} from './use-circle-fire'

const DAY = '2026-12-19'
const tonight = (over: Partial<CircleTonight> = {}): CircleTonight => ({
  circleId: 'c1',
  memberCount: 3,
  streak: 2,
  members: ['u1', 'u2', 'u3'].map((id, i) => ({
    userId: id,
    displayName: `M${i}`,
    joinedAt: '2026-12-01T00:00:00Z',
    lit: i === 1,
    litAt: i === 1 ? '2026-12-19T19:00:00Z' : null,
    nudged: false,
  })),
  prayer: {
    id: 'p1',
    body: 'x',
    userId: 'u2',
    authorName: 'M1',
    prayedCount: 3,
    prayerUserIds: ['a', 'b', 'c'],
    newCount: 2,
  },
  praise: { id: 'q1', body: 'y', userId: 'u3', authorName: 'M2', cheerCount: 5, cheered: false },
  ...over,
})

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)
const youLit = (key: readonly unknown[]) => client.getQueryData<CircleTonight>(key)?.members[0].lit

/** A promise the test settles by hand, so the screen can be inspected while the server call is in flight. */
const deferred = <T,>() => {
  let resolve!: (v: T) => void
  let reject!: (e: Error) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

afterEach(async () => {
  await cleanup()
})

beforeEach(() => {
  jest.resetAllMocks()
  mockUser = 'u1'
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  })
  mockGet.mockResolvedValue(tonight())
  bindQuestStore(null)
  bindQuestStore('u1')
})

async function mount(onFailure?: jest.Mock) {
  const hook = await renderHook(
    () => ({ q: useCircleTonight(DAY), fire: useCircleFire(DAY, onFailure) }),
    { wrapper },
  )
  await waitFor(() => expect(hook.result.current.q.data).toBeTruthy())
  return hook
}

describe('tonight, asked for at launch', () => {
  const day = dayKey(new Date())
  it('is one request: a tab opened meanwhile waits for the same answer, and fails with it', async () => {
    const call = deferred<CircleTonight>()
    mockGet.mockReturnValue(call.promise)
    await renderHook(() => useTonightEarly('u1', false), { wrapper })
    const tab = await renderHook(() => useCircleTonight(day), { wrapper })
    expect(mockGet.mock.calls).toEqual([[day]])
    await act(async () => call.reject(new Error('The server did not answer.')))
    await waitFor(() => expect(tab.result.current.isError).toBe(true))
    expect(tab.result.current.isFetching).toBe(false)
    expect(mockGet).toHaveBeenCalledTimes(1)
  })
  it('is not asked for by someone with no circle, or signed out', async () => {
    await renderHook(() => useTonightEarly('u1', true), { wrapper })
    await renderHook(() => useTonightEarly(null, false), { wrapper })
    expect(mockGet).not.toHaveBeenCalled()
  })
})

describe('light the fire', () => {
  it('lights you at once, then keeps what the server says, and feeds the weekly fire quest', async () => {
    const call = deferred<{ inserted: boolean }>()
    mockLight.mockReturnValue(call.promise)
    const { result } = await mount()
    expect(youLit(circleKey('u1', DAY))).toBe(false)
    await act(async () => result.current.fire.light())
    await waitFor(() => expect(youLit(circleKey('u1', DAY))).toBe(true)) // before the server answered
    expect(getQuestState().fireNights).toHaveLength(0) // the quest waits for the server
    mockGet.mockResolvedValue(
      tonight({
        members: tonight().members.map((m, i) => (i === 0 ? { ...m, lit: true, litAt: 'T' } : m)),
      }),
    )
    await act(async () => call.resolve({ inserted: true }))
    await waitFor(() => expect(getQuestState().fireNights).toHaveLength(1))
    expect(mockLight).toHaveBeenCalledWith(DAY)
  })

  it('rolls back and says why when the server call fails (offline) or refuses', async () => {
    const onFailure = jest.fn()
    mockLight.mockRejectedValueOnce(new Error('Failed to fetch'))
    const { result } = await mount(onFailure)
    await act(async () => result.current.fire.light())
    await waitFor(() =>
      expect(onFailure).toHaveBeenCalledWith({ action: 'light', permanent: false }),
    )
    expect(youLit(circleKey('u1', DAY))).toBe(false)
    expect(getQuestState().fireNights).toHaveLength(0)

    mockLight.mockRejectedValueOnce(new Error('not allowed'))
    await act(async () => result.current.fire.light())
    await waitFor(() =>
      expect(onFailure).toHaveBeenLastCalledWith({ action: 'light', permanent: true }),
    )
  })

  it('does not credit the next account when the user switches mid-request', async () => {
    const call = deferred<{ inserted: boolean }>()
    mockLight.mockReturnValue(call.promise)
    const { result } = await mount()
    await act(async () => result.current.fire.light())
    bindQuestStore('u2') // another account signs in while the call is in flight
    await act(async () => call.resolve({ inserted: true }))
    expect(getQuestState().fireNights).toHaveLength(0) // u2's quests are untouched
    bindQuestStore(null)
    bindQuestStore('u1')
    expect(getQuestState().fireNights).toHaveLength(0) // and u1 never got the night (it was not saved for them either)
  })

  it('a double tap sends idempotent calls that the server counts once (the result is lit either way)', async () => {
    mockLight.mockResolvedValueOnce({ inserted: true }).mockResolvedValueOnce({ inserted: false })
    const { result } = await mount()
    mockGet.mockResolvedValue(
      tonight({
        members: tonight().members.map((m, i) => (i === 0 ? { ...m, lit: true, litAt: 'T' } : m)),
      }),
    )
    await act(async () => {
      result.current.fire.light()
      result.current.fire.light()
    })
    await waitFor(() => expect(mockLight).toHaveBeenCalledTimes(2))
    expect(youLit(circleKey('u1', DAY))).toBe(true)
    expect(getQuestState().fireNights).toHaveLength(1) // the quest records one night either way
  })
})

describe('pray and cheer', () => {
  it('"I prayed" counts at once, finishes the Circle daily quest and the weekly prayer once the server confirms', async () => {
    const call = deferred<{ inserted: boolean }>()
    mockPray.mockReturnValue(call.promise)
    const { result } = await mount()
    await act(async () => result.current.fire.pray('p1'))
    await waitFor(() =>
      expect(client.getQueryData<CircleTonight>(circleKey('u1', DAY))?.prayer?.prayedCount).toBe(4),
    )
    expect(getQuestState().done).not.toContain('circle-prayed')
    await act(async () => call.resolve({ inserted: true }))
    await waitFor(() => expect(getQuestState().done).toContain('circle-prayed'))
    expect(getQuestState().prayDays).toHaveLength(1)
  })

  it('a failed prayer rolls back and finishes nothing', async () => {
    const onFailure = jest.fn()
    mockPray.mockRejectedValue(new Error('Failed to fetch'))
    const { result } = await mount(onFailure)
    await act(async () => result.current.fire.pray('p1'))
    await waitFor(() =>
      expect(onFailure).toHaveBeenCalledWith({ action: 'pray', permanent: false }),
    )
    expect(client.getQueryData<CircleTonight>(circleKey('u1', DAY))?.prayer?.prayedCount).toBe(3)
    expect(getQuestState().done).toEqual([])
  })

  it('cheering counts once and rolls back on failure', async () => {
    const onFailure = jest.fn()
    mockCheer.mockResolvedValueOnce({ inserted: true }).mockRejectedValueOnce(new Error('offline'))
    const { result } = await mount(onFailure)
    mockGet.mockResolvedValue(
      tonight({ praise: { ...tonight().praise!, cheered: true, cheerCount: 6 } }),
    )
    await act(async () => result.current.fire.cheer('q1'))
    await waitFor(() =>
      expect(client.getQueryData<CircleTonight>(circleKey('u1', DAY))?.praise?.cheered).toBe(true),
    )
    mockGet.mockResolvedValue(tonight({ praise: { ...tonight().praise!, cheered: false } }))
    await act(async () => result.current.fire.cheer('q1'))
    await waitFor(() =>
      expect(onFailure).toHaveBeenCalledWith({ action: 'cheer', permanent: false }),
    )
  })

  it('a bleat is one server call and never touches the quests', async () => {
    mockBleat.mockResolvedValue({ inserted: true })
    const { result } = await mount()
    await act(async () => result.current.fire.bleat('u3'))
    expect(mockBleat).toHaveBeenCalledWith('u3', DAY)
    expect(getQuestState().done).toEqual([])
  })
})

describe('nudge a sleeping friend', () => {
  const nudged = (id: string) =>
    client.getQueryData<CircleTonight>(circleKey('u1', DAY))?.members.find((m) => m.userId === id)
      ?.nudged

  it('shows "Nudge sent" at once and keeps it when the server agrees', async () => {
    const call = deferred<{ inserted: boolean }>()
    mockBleat.mockReturnValue(call.promise)
    const { result } = await mount()
    expect(nudged('u3')).toBe(false)
    await act(async () => result.current.fire.bleat('u3'))
    await waitFor(() => expect(nudged('u3')).toBe(true))
    expect(nudged('u1')).toBe(false)
    mockGet.mockResolvedValue(
      tonight({
        members: tonight().members.map((m) => (m.userId === 'u3' ? { ...m, nudged: true } : m)),
      }),
    )
    await act(async () => call.resolve({ inserted: true }))
    await waitFor(() => expect(nudged('u3')).toBe(true))
  })

  it('rolls the lock back when the nudge fails', async () => {
    const onFailure = jest.fn()
    mockBleat.mockRejectedValue(new Error('Failed to fetch'))
    const { result } = await mount(onFailure)
    await act(async () => result.current.fire.bleat('u3'))
    await waitFor(() =>
      expect(onFailure).toHaveBeenCalledWith({ action: 'bleat', permanent: false }),
    )
    expect(nudged('u3')).toBe(false)
  })
})

describe('auto-light on the first foreground of the day', () => {
  const today = () => dayKey(new Date())
  const mountAuto = (user: string, enabled = true) => {
    bindQuestStore(null)
    bindQuestStore(user)
    return renderHook(() => useAutoLightFire(user, enabled), { wrapper })
  }

  it('lights the fire once for the day, feeds the fire quest, and not again on later foregrounds', async () => {
    mockLight.mockResolvedValue({ inserted: true })
    await mountAuto('auto1')
    await waitFor(() => expect(getQuestState().fireNights).toHaveLength(1))
    expect(mockLight).toHaveBeenCalledTimes(1)
    expect(mockLight).toHaveBeenCalledWith(today())
    await act(async () => mockAppState('active'))
    expect(mockLight).toHaveBeenCalledTimes(1)
  })

  it('does nothing without a circle', async () => {
    await mountAuto('auto2', false)
    await act(async () => mockAppState('active'))
    expect(mockLight).not.toHaveBeenCalled()
  })

  it('tries again on the next foreground after an offline failure, but not after a refusal', async () => {
    mockLight
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ inserted: true })
    await mountAuto('auto3')
    await waitFor(() => expect(mockLight).toHaveBeenCalledTimes(1))
    await act(async () => mockAppState('active'))
    await waitFor(() => expect(mockLight).toHaveBeenCalledTimes(2))

    mockLight.mockReset()
    mockLight.mockRejectedValue(new Error('not allowed'))
    await mountAuto('auto4')
    await waitFor(() => expect(mockLight).toHaveBeenCalledTimes(1))
    await act(async () => mockAppState('active'))
    expect(mockLight).toHaveBeenCalledTimes(1)
  })
})

describe('the local day', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  it("moves at local midnight, which is when every member's fire resets", async () => {
    jest.setSystemTime(new Date(2026, 11, 19, 23, 59, 30))
    const { result } = await renderHook(() => useLocalDay())
    expect(result.current).toBe('2026-12-19')
    await act(async () => jest.advanceTimersByTime(32_000))
    expect(result.current).toBe('2026-12-20')
  })

  it('refreshes when the app comes back to the foreground', async () => {
    jest.setSystemTime(new Date(2026, 11, 19, 12, 0, 0))
    const { result } = await renderHook(() => useLocalDay())
    jest.setSystemTime(new Date(2026, 11, 20, 8, 0, 0))
    await act(async () => mockAppState('active'))
    expect(result.current).toBe('2026-12-20')
  })
})
