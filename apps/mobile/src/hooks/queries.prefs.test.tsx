import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'

const mockUpdate = jest.fn<(id: string, patch: object) => Promise<void>>()
jest.mock('./use-auth-context', () => ({ useAuthContext: () => ({}), useUserId: () => 'u1' }))
jest.mock('../services/notifications', () => ({
  updatePrefs: (id: string, patch: object) => mockUpdate(id, patch),
}))
jest.mock('./use-paywall', () => ({ useShowPaywallAfterFirstReading: () => jest.fn() }))
jest.mock('../lib/supabase', () => ({ supabase: {} }))

import { qk, useUpdatePrefs } from './queries'

const before = { daily_reminder: true, reminder_hour: 20 }

async function run() {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  qc.setQueryData(qk.prefs('u1'), before)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return { qc, ...(await renderHook(() => useUpdatePrefs(), { wrapper })) }
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('useUpdatePrefs', () => {
  it('applies a change optimistically', async () => {
    mockUpdate.mockResolvedValue()
    const { qc, result } = await run()
    await act(async () => result.current.mutate({ reminder_hour: 21 }))
    expect(mockUpdate).toHaveBeenCalledWith('u1', { reminder_hour: 21 })
    expect(qc.getQueryData(qk.prefs('u1'))).toMatchObject({ reminder_hour: 21 })
  })

  it('puts the old value back when saving fails', async () => {
    mockUpdate.mockRejectedValue(new Error('offline'))
    const { qc, result } = await run()
    await act(async () => result.current.mutate({ reminder_hour: 21 }))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(qc.getQueryData(qk.prefs('u1'))).toEqual(before)
  })
})
