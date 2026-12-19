import { beforeEach, describe, expect, it, jest } from '@jest/globals'

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
const mockSuccess = jest.fn()
jest.mock('../components/ui/haptics', () => ({ haptic: { success: () => mockSuccess(), tap: () => undefined } }))

import { questEvents } from './quest-events'
import { bindQuestStore, getQuestState } from './quest-store'

beforeEach(() => {
  jest.clearAllMocks()
  bindQuestStore(null)
  bindQuestStore('u1')
})

describe('quest events', () => {
  it('buzzes once when a quest finishes, and not again for a repeat', () => {
    expect(questEvents.questionAnswered()).toBe(true)
    expect(questEvents.questionAnswered()).toBe(false)
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })

  it('buzzes for Read Luke 2 but not for another chapter', () => {
    expect(questEvents.chapterRead('JHN', 1)).toBe(false)
    expect(mockSuccess).not.toHaveBeenCalled()
    expect(questEvents.chapterRead('LUK', 2)).toBe(true)
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })

  it('the stub events finish their quests and buzz', () => {
    questEvents.stubVerseMemorized()
    questEvents.stubGratitudePracticed()
    questEvents.stubCirclePrayed()
    expect(getQuestState().done).toEqual(['memorize-verse', 'practice-gratitude', 'circle-prayed'])
    expect(mockSuccess).toHaveBeenCalledTimes(3)
  })

  it('lighting the Circle fire records a night without finishing a quest', () => {
    questEvents.stubCircleFireLit()
    expect(getQuestState().fireNights).toHaveLength(1)
    expect(getQuestState().done).toEqual([])
    expect(mockSuccess).not.toHaveBeenCalled()
  })
})
