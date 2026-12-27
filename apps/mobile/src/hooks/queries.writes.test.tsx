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
      delete: () => ({ match: () => ({ in: () => mockUpsert() }) }),
    }),
    rpc: () => mockRpc(),
  },
}))
jest.mock('../services/notifications', () => ({}))
jest.mock('../services/chat', () => ({}))
jest.mock('./use-auth-context', () => ({ useUserId: () => 'u1' }))

import { Alert } from 'react-native'
import { getWelcome, setWelcome } from '../lib/welcome-store'
import { qk, useEncourage, useJoinCircle, useToggleBookmark } from './queries'

let qc: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
)
const lost = { error: { message: 'Error: The server did not answer.' } }
beforeEach(() => {
  jest.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { mutations: { networkMode: 'always' } } })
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

describe('a bookmark', () => {
  const row = { user_id: 'u1', book_id: 'PSA', chapter: 23, verse: 1, created_at: '2026-12-01' }
  const at = { bookId: 'PSA', chapter: 23, verses: [1] }
  const kept = () => qc.getQueryData<{ verse: number }[]>(qk.bookmarks)!.map((b) => b.verse)

  it('is gone at once, and back when the server does not take it', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    let answer = (_: { error: unknown }) => {}
    mockUpsert.mockReturnValueOnce(new Promise((ok) => (answer = ok)))
    qc.setQueryData(qk.bookmarks, [row])
    const { result } = await renderHook(() => useToggleBookmark(), { wrapper })
    await act(async () => result.current.mutate({ ...at, on: false }))
    expect(kept()).toEqual([])
    await act(async () => answer(lost))
    await waitFor(() => expect(kept()).toEqual([1]))
    expect(alert).toHaveBeenCalledWith('Not saved', expect.any(String))
  })

  it('two that fail both come back', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    mockUpsert.mockResolvedValue(lost)
    qc.setQueryData(qk.bookmarks, [row, { ...row, verse: 2 }])
    const { result } = await renderHook(() => useToggleBookmark(), { wrapper })
    await act(async () => {
      result.current.mutate({ ...at, on: false })
      result.current.mutate({ ...at, verses: [2], on: false })
    })
    await waitFor(() => expect(kept().sort()).toEqual([1, 2]))
  })

  it('is there at once, with those of other verses', async () => {
    mockUpsert.mockResolvedValue({ error: null })
    qc.setQueryData(qk.bookmarks, [row])
    const { result } = await renderHook(() => useToggleBookmark(), { wrapper })
    await act(async () => result.current.mutate({ ...at, verses: [2, 3], on: true }))
    expect(kept()).toEqual([2, 3, 1])
  })
})
