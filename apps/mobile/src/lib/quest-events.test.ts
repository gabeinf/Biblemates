import { beforeEach, describe, expect, it, jest } from '@jest/globals'

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
const mockSuccess = jest.fn()
jest.mock('../components/ui/haptics', () => ({
  haptic: { success: () => mockSuccess(), tap: () => undefined },
}))

import { questEvents } from './quest-events'
import { classicContent } from '../../jest.content'
import { bindQuestStore, getQuestState, setContent } from './quest-store'

beforeEach(() => {
  jest.clearAllMocks()
  setContent(classicContent())
  bindQuestStore(null)
  bindQuestStore('u1')
})

describe('quest events', () => {
  it('buzzes once when a quest finishes, and not again for a repeat', () => {
    expect(questEvents.questionAnswered()).toBe(true)
    expect(questEvents.questionAnswered()).toBe(false)
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })

  it('buzzes for the chapter of the day but not for another chapter', () => {
    expect(questEvents.chapterRead('JHN', 1)).toBe(false)
    expect(mockSuccess).not.toHaveBeenCalled()
    expect(questEvents.chapterRead('LUK', 2)).toBe(true)
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })

  it('the verse and gratitude sessions finish their quests and buzz', () => {
    questEvents.verseMemorized()
    questEvents.gratitudePracticed()
    expect(getQuestState().done).toEqual(['memorize-verse', 'practice-gratitude'])
    expect(mockSuccess).toHaveBeenCalledTimes(2)
  })

  it('"I prayed" finishes the Circle daily quest (the 5th) once, and counts a weekly prayer', () => {
    expect(questEvents.circlePrayed()).toBe(true)
    expect(getQuestState().done).toEqual(['circle-prayed'])
    expect(getQuestState().prayDays).toHaveLength(1)
    expect(mockSuccess).toHaveBeenCalledTimes(1)
    expect(questEvents.circlePrayed()).toBe(false) // a repeat the same day changes nothing
    expect(getQuestState().prayDays).toHaveLength(1)
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })

  it('lighting the Circle fire feeds the weekly quest once a day without finishing a daily quest', () => {
    questEvents.circleFireLit()
    questEvents.circleFireLit() // the same night again
    expect(getQuestState().fireNights).toHaveLength(1)
    expect(getQuestState().done).toEqual([])
    expect(mockSuccess).not.toHaveBeenCalled()
  })
})
