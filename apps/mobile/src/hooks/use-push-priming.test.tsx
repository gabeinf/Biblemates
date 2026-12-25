import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook, waitFor } from '@testing-library/react-native'

let mockPath = '/session'
let mockDone: string[] = []
let mockLog: unknown[] = []
jest.mock('expo-router', () => ({ usePathname: () => mockPath }))
jest.mock('./use-session-state', () => ({ useSessionState: () => ({ done: mockDone }) }))
jest.mock('./use-reading-state', () => ({ useReadingView: () => ({ log: mockLog }) }))
const mockShould = jest.fn<() => Promise<boolean>>()
const mockAnswer = jest.fn<(u: string, yes: boolean) => Promise<void>>()
jest.mock('../services/notifications', () => ({
  shouldPrimePush: () => mockShould(),
  answerPushPriming: (u: string, yes: boolean) => mockAnswer(u, yes),
}))

import { usePushPriming } from './use-push-priming'

beforeEach(() => {
  jest.resetAllMocks()
  mockPath = '/today'
  mockDone = []
  mockLog = []
  mockShould.mockResolvedValue(true)
  mockAnswer.mockResolvedValue(undefined)
})

describe('push priming after the first earn', () => {
  it('stays quiet until a session or a reading is finished', async () => {
    const { result } = await renderHook(() => usePushPriming('u1', true))
    expect(mockShould).not.toHaveBeenCalled()
    expect(result.current.asking).toBe(false)
  })

  it.each([
    ['a finished session', () => (mockDone = ['read'])],
    ['a finished reading', () => (mockLog = [{}])],
  ])('offers the sheet once after %s, back on a tab', async (_n, earn) => {
    earn()
    const { result } = await renderHook(() => usePushPriming('u1', true))
    await waitFor(() => expect(result.current.asking).toBe(true))
    await act(async () => result.current.answer(true))
    expect(result.current.asking).toBe(false)
    expect(mockAnswer).toHaveBeenCalledWith('u1', true)
    expect(mockShould).toHaveBeenCalledTimes(1)
  })

  it('waits while a session is open, then offers it on the tab', async () => {
    mockDone = ['read']
    mockPath = '/session'
    const { result, rerender } = await renderHook(() => usePushPriming('u1', true))
    expect(mockShould).not.toHaveBeenCalled()
    mockPath = '/study'
    await rerender({})
    await waitFor(() => expect(result.current.asking).toBe(true))
  })

  it('comes last: never while something else waits for the screen', async () => {
    mockDone = ['read']
    const { result, rerender } = await renderHook(
      ({ clear }: { clear: boolean }) => usePushPriming('u1', clear),
      { initialProps: { clear: false } },
    )
    expect(mockShould).not.toHaveBeenCalled()
    await rerender({ clear: true })
    await waitFor(() => expect(result.current.asking).toBe(true))
  })

  it('does not show it when the user already answered or the OS decided', async () => {
    mockDone = ['read']
    mockShould.mockResolvedValue(false)
    const { result } = await renderHook(() => usePushPriming('u1', true))
    await waitFor(() => expect(mockShould).toHaveBeenCalled())
    expect(result.current.asking).toBe(false)
  })
})
