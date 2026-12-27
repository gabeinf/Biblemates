// Writes have a time limit, so an answer can be lost after the server took them: sent again, they must be the same row.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const mockInsert = jest.fn<(table: string, row: { id?: string }) => Promise<{ error: unknown }>>()
const mockUpsert = jest.fn<() => Promise<{ error: unknown }>>()
const mockRpc = jest.fn<() => Promise<{ data?: unknown; error: unknown }>>()
jest.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      insert: (row: { id?: string }) => mockInsert(table, row),
      upsert: () => mockUpsert(),
    }),
    rpc: () => mockRpc(),
  },
}))
jest.mock('../services/notifications', () => ({}))
jest.mock('../services/chat', () => ({}))
jest.mock('./use-paywall', () => ({ useShowPaywallAfterFirstReading: () => jest.fn() }))
jest.mock('./use-auth-context', () => ({ useUserId: () => 'u1' }))
jest.mock('../lib/quest-events', () => ({ questEvents: { questionAnswered: jest.fn() } }))

import { Alert } from 'react-native'
import { getWelcome, setWelcome } from '../lib/welcome-store'
import {
  qk,
  useCreatePrayerRequest,
  useCreateReflection,
  useEncourage,
  useJoinCircle,
  useMarkDayComplete,
} from './queries'

let qc: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
)
const lost = { error: { message: 'Error: The server did not answer.' } }
beforeEach(() => {
  jest.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { mutations: { networkMode: 'always' } } })
})

describe('words sent again after a lost answer', () => {
  const words = { circleId: 'c1', body: 'Stay close', visibility: 'circle' as const }

  it('keep their id, and "already there" counts as saved', async () => {
    mockInsert.mockResolvedValueOnce(lost).mockResolvedValueOnce({ error: { code: '23505' } })
    const { result } = await renderHook(() => useCreateReflection(), { wrapper })
    await act(() => result.current.mutateAsync(words).catch(() => undefined))
    await act(() => result.current.mutateAsync(words))
    const [a, b] = mockInsert.mock.calls.map((c) => c[1].id)
    expect(a).toMatch(/^[0-9a-f-]{36}$/)
    expect(b).toBe(a)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('get a new id once edited, or once saved', async () => {
    mockInsert.mockResolvedValueOnce(lost).mockResolvedValue({ error: null })
    const { result } = await renderHook(() => useCreatePrayerRequest('c1'), { wrapper })
    await act(() => result.current.mutateAsync('Pray for me').catch(() => undefined))
    await act(() => result.current.mutateAsync('Pray for my exam'))
    await act(() => result.current.mutateAsync('Pray for my exam')) // the next day, the same words
    expect(new Set(mockInsert.mock.calls.map((c) => c[1].id)).size).toBe(3)
  })
})

describe('a prayer for a friend sent again after a lost answer', () => {
  const p = { circleId: 'c1', toUser: 'u2', kind: 'praying' as const }
  it('is the same row, and says that the first try did not go through', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    mockInsert.mockResolvedValueOnce(lost).mockResolvedValueOnce({ error: { code: '23505' } })
    const { result } = await renderHook(() => useEncourage(), { wrapper })
    await act(() => result.current.mutateAsync(p).catch(() => undefined))
    expect(alert).toHaveBeenCalledWith('Not saved', expect.any(String))
    await act(() => result.current.mutateAsync(p))
    const [a, b] = mockInsert.mock.calls.map((c) => c[1].id)
    expect(a).toBeTruthy()
    expect(b).toBe(a)
    expect(alert).toHaveBeenCalledTimes(1)
  })
  it('is the same row, also with a prayer for someone else in between', async () => {
    mockInsert.mockResolvedValueOnce(lost).mockResolvedValue({ error: null })
    const { result } = await renderHook(() => useEncourage(), { wrapper })
    await act(() => result.current.mutateAsync(p).catch(() => undefined))
    await act(() => result.current.mutateAsync({ ...p, toUser: 'u3' }))
    await act(() => result.current.mutateAsync(p))
    const [a, other, b] = mockInsert.mock.calls.map((c) => c[1].id)
    expect(b).toBe(a)
    expect(other).not.toBe(a)
  })
})

describe('a finished day that could not be saved', () => {
  it('takes its check back, also without a connection', async () => {
    mockUpsert.mockResolvedValue(lost)
    qc.setQueryData(qk.completions('cs1'), [])
    const { result } = await renderHook(() => useMarkDayComplete('cs1'), { wrapper })
    await act(() => result.current.mutateAsync(3).catch(() => undefined))
    expect(qc.getQueryData(qk.completions('cs1'))).toEqual([])
  })
})

describe('joining a circle when only the answer is lost', () => {
  it('looks again which circle I am in', async () => {
    mockRpc.mockResolvedValue({ error: { message: 'You are already in a circle' } })
    qc.setQueryData(qk.circle('u1'), null)
    const { result } = await renderHook(() => useJoinCircle(), { wrapper })
    await act(() => result.current.mutateAsync('ABC123').catch(() => undefined))
    expect(qc.getQueryState(qk.circle('u1'))?.isInvalidated).toBe(true)
  })
  it('forgets that the one of the sign-up was full', async () => {
    setWelcome('Ruth', 'full')
    mockRpc.mockResolvedValue({ data: { id: 'c2' }, error: null })
    const { result } = await renderHook(() => useJoinCircle(), { wrapper })
    await act(() => result.current.mutateAsync('ABC123'))
    expect(getWelcome()).toEqual({ name: 'Ruth' }) // still a first welcome
  })
})
