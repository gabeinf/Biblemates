import { beforeEach, describe, expect, it, jest } from '@jest/globals'

// A SecureStore that rejects keys the way the real one does ("." "-" "_" and alphanumerics only).
const mockSaved = new Map<string, string>()
const mockValidKey = (k: string) => /^[\w.-]+$/.test(k)
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => {
    if (!mockValidKey(k)) throw new Error('Invalid key provided to SecureStore')
    return mockSaved.get(k) ?? null
  },
  setItem: (k: string, v: string) => {
    if (!mockValidKey(k)) throw new Error('Invalid key provided to SecureStore')
    mockSaved.set(k, v)
  },
}))
jest.mock('../components/ui/haptics', () => ({ haptic: { success: () => undefined, tap: () => undefined } }))

import { bindTodayStore, chapterRead, completeTodayGoal, getTodayState, pickWeather, setReadTarget } from './today-store'

beforeEach(() => {
  mockSaved.clear()
  bindTodayStore(null)
})

describe('today store', () => {
  it('saves the day on the device and restores it after a relaunch (native keys are valid)', () => {
    bindTodayStore('user-1')
    completeTodayGoal('pray')
    pickWeather(3)
    expect(mockSaved.size).toBe(1) // it did save: an invalid key would have been swallowed and left this at 0
    bindTodayStore(null) // relaunch
    expect(getTodayState().done).toEqual([])
    bindTodayStore('user-1')
    expect(getTodayState()).toMatchObject({ done: ['pray'], weather: 3 })
    expect(getTodayState().pending).toHaveLength(1) // still unsent, so it is still queued
  })

  it('keeps each account’s day separate', () => {
    bindTodayStore('user-1')
    completeTodayGoal('love')
    bindTodayStore('user-2')
    expect(getTodayState().done).toEqual([])
    bindTodayStore('user-1')
    expect(getTodayState().done).toEqual(['love'])
  })

  it('finishes the read goal from the reading event only for the target chapter', () => {
    bindTodayStore('user-1')
    setReadTarget({ book_id: 'PSA', chapter: 23 })
    expect(chapterRead('PSA', 1)).toBe(false)
    expect(chapterRead('PSA', 23)).toBe(true)
    expect(chapterRead('PSA', 23)).toBe(false) // once
    expect(getTodayState().done).toEqual(['read'])
  })
})
