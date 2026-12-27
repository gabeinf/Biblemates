import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import { bindReadingStore, finishReading } from '../lib/reading-store'
import { finishGuided } from '../lib/session-events'
import { bindSessionStore } from '../lib/session-store'
import { bindQuestStore } from '../lib/quest-store'
import { bindTodayStore } from '../lib/today-store'
import { todayIso } from '../lib/study-day'
import type { CircleStudy } from '../types/db'

const mockMark = jest.fn()
let mockDone: { user_id: string; day_number: number }[] | undefined
jest.mock('./queries', () => ({
  useCompletions: () => ({ data: mockDone }),
  useMarkDayComplete: () => ({ mutate: mockMark }),
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/ui/haptics', () => ({ haptic: { success: () => undefined } }))

import { useStudyDay } from './use-study-day'

const study = {
  id: 'cs1',
  started_on: todayIso(),
  study: { total_days: 2, days: [{ day_number: 1, book_id: 'JHN', chapter: 3 }] },
} as unknown as CircleStudy
const run = () => renderHook(() => useStudyDay('u1', study))

beforeEach(() => {
  jest.useFakeTimers()
  mockMark.mockClear()
  mockDone = [{ user_id: 'u2', day_number: 1 }]
  for (const bind of [bindReadingStore, bindSessionStore, bindQuestStore, bindTodayStore]) {
    bind(null)
    bind('u1')
  }
})
afterEach(() => void jest.useRealTimers())

describe('the day of the circle’s study', () => {
  it('is done once its chapter was read, and not by another one', async () => {
    await run()
    await act(async () => void finishReading('PSA', 6))
    expect(mockMark).not.toHaveBeenCalled()
    await act(async () => void finishReading('JHN', 3))
    expect(mockMark.mock.calls).toEqual([[1]])
  })

  it('is done by the Read session too, also when that was done today with another chapter', async () => {
    finishGuided('read', {}, { book: 'PSA', chapter: 6 })
    await run()
    expect(mockMark).not.toHaveBeenCalled()
    await act(async () => void finishGuided('read', {}, { book: 'JHN', chapter: 3 }))
    expect(mockMark.mock.calls).toEqual([[1]])
  })

  it('is sent again until the server has it, and never when it has', async () => {
    finishReading('JHN', 3)
    const view = await run()
    await act(async () => void jest.advanceTimersByTime(30_000))
    expect(mockMark).toHaveBeenCalledTimes(2)
    mockDone = [{ user_id: 'u1', day_number: 1 }]
    await view.rerender({})
    await act(async () => void jest.advanceTimersByTime(90_000))
    expect(mockMark).toHaveBeenCalledTimes(2)
  })

  it('waits until it is known which days are done', async () => {
    finishReading('JHN', 3)
    mockDone = undefined
    await run()
    expect(mockMark).not.toHaveBeenCalled()
  })
})
