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

import { bindQuestStore, completeDaily, getQuestState } from './quest-store'

beforeEach(() => {
  mockSaved.clear()
  bindQuestStore(null)
})

describe('quest store on a device', () => {
  it('saves under a key SecureStore accepts, so quests survive a relaunch', () => {
    bindQuestStore('user-1')
    completeDaily('read-luke-2')
    expect(mockSaved.size).toBe(1) // an invalid key is swallowed by the store, which used to leave this at 0
    bindQuestStore(null) // relaunch
    bindQuestStore('user-1')
    expect(getQuestState().done).toEqual(['read-luke-2'])
  })
})
