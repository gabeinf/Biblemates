import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockStore = new Map<string, string>()
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockStore.get(k) ?? null,
  setItem: (k: string, v: string) => void mockStore.set(k, v),
}))

import {
  bindQuestStore,
  completeDaily,
  getQuestState,
  lightFireNight,
  markSeasonSeen,
  openCrate,
  readChapter,
  refreshQuests,
  settlePendingClaim,
  subscribeQuests,
} from './quest-store'

const FRI = new Date(2026, 11, 18, 9, 0)

beforeEach(() => {
  mockStore.clear()
  bindQuestStore(null) // forget the last test's user
  bindQuestStore('u1', FRI)
})

describe('quest store', () => {
  it('finishes a quest once and saves it for the next launch', () => {
    expect(completeDaily('answer-question', FRI)).toBe(true)
    expect(completeDaily('answer-question', FRI)).toBe(false)
    bindQuestStore(null)
    bindQuestStore('u1', FRI) // a relaunch
    expect(getQuestState().done).toEqual(['answer-question'])
  })

  it('keeps each user separate', () => {
    completeDaily('answer-question', FRI)
    bindQuestStore('u2', FRI)
    expect(getQuestState().done).toEqual([])
    bindQuestStore('u1', FRI)
    expect(getQuestState().done).toEqual(['answer-question'])
  })

  it('finishes Read Luke 2 from the chapter event only for LUK 2', () => {
    expect(readChapter('JHN', 3, FRI)).toBe(false)
    expect(readChapter('LUK', 2, FRI)).toBe(true)
    expect(getQuestState().done).toEqual(['read-luke-2'])
    expect(getQuestState().readDays).toEqual(['2026-12-18'])
  })

  it('opens a crate once and keeps the claim pending until the server pays it', () => {
    completeDaily('read-luke-2', FRI)
    completeDaily('answer-question', FRI)
    expect(openCrate(0, FRI)).toBe(10)
    expect(openCrate(0, FRI)).toBeNull()
    expect(getQuestState().pending).toEqual([{ day: '2026-12-18', tier: 0, done: 2 }])
    bindQuestStore(null)
    bindQuestStore('u1', FRI) // killed offline before it synced: the claim survives
    expect(getQuestState().pending).toHaveLength(1)
    expect(openCrate(0, FRI)).toBeNull()
    settlePendingClaim({ day: '2026-12-18', tier: 0 })
    expect(getQuestState().pending).toEqual([])
    expect(getQuestState().claimed).toEqual([0])
  })

  it('resets at midnight when refreshed and notifies subscribers', () => {
    completeDaily('read-luke-2', FRI)
    const listener = jest.fn()
    const off = subscribeQuests(listener)
    refreshQuests(new Date(2026, 11, 18, 23, 59))
    expect(listener).not.toHaveBeenCalled() // nothing reset yet
    refreshQuests(new Date(2026, 11, 19, 0, 0))
    expect(listener).toHaveBeenCalledTimes(1)
    expect(getQuestState().done).toEqual([])
    off()
  })

  it('records fire nights and clears the Season dot once', () => {
    lightFireNight(FRI)
    expect(getQuestState().fireNights).toEqual(['2026-12-18'])
    expect(getQuestState().seasonSeen).toBe(false)
    markSeasonSeen()
    expect(getQuestState().seasonSeen).toBe(true)
  })

  it('survives unreadable saved data', () => {
    mockStore.set('quests:v1:u3', '{{{')
    bindQuestStore('u3', FRI)
    expect(getQuestState().done).toEqual([])
  })
})
