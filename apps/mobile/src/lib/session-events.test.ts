import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
const mockHaptic = jest.fn()
jest.mock('../components/ui/haptics', () => ({
  haptic: { success: () => mockHaptic(), tap: () => undefined },
}))

import { bindQuestStore, getQuestState } from './quest-store'
import { bindTodayStore, getTodayState, setReadTarget } from './today-store'
import {
  applyServerReading,
  bindReadingStore,
  getReadingState,
  startReadingPlan,
} from './reading-store'
import { bindSessionStore, getSessionState } from './session-store'
import { emptyBase, viewOf } from './reading-state'
import { finishGuided, heardSessions, readFinishedInStudy } from './session-events'
import { questEvents } from './quest-events'
import { todayEvents } from './today-events'
import { DEFAULT_PASSAGE } from './session-scripts'

const noon = new Date(2026, 11, 19, 12)

beforeEach(() => {
  // Events that take no clock (the Study reader's) read the real one: pin it, or the day flips with the machine's timezone.
  jest.useFakeTimers({ now: noon })
  jest.clearAllMocks()
  for (const bind of [bindQuestStore, bindTodayStore, bindReadingStore, bindSessionStore])
    bind(null)
  for (const bind of [bindQuestStore, bindTodayStore, bindReadingStore, bindSessionStore])
    (bind as (u: string) => void)('u1')
})

afterEach(() => {
  jest.useRealTimers()
})

describe('finishing a Today goal session', () => {
  it.each([
    ['pray', 'pray'],
    ['love', 'love'],
  ] as const)('%s finishes the %s goal and the session', (id, goal) => {
    const r = finishGuided(id, { who: 'Rachel' }, DEFAULT_PASSAGE, noon)
    expect(r).toMatchObject({ completed: true, first: true })
    expect(getTodayState().done).toEqual([goal])
    expect(getSessionState().done).toEqual([id])
    expect(getSessionState().pending).toEqual([{ day: '2026-12-19', id, ctx: { who: 'Rachel' } }])
  })

  it('is idempotent: a double tap finishes and queues once', () => {
    finishGuided('love', {}, DEFAULT_PASSAGE, noon)
    const again = finishGuided('love', {}, DEFAULT_PASSAGE, noon)
    expect(again.completed).toBe(false)
    expect(getSessionState().pending).toHaveLength(1)
    expect(getTodayState().pending).toHaveLength(1)
  })
})

describe('finishing a quest session', () => {
  it.each([
    ['q0', 'read-luke-2'],
    ['q1', 'answer-question'],
    ['q2', 'memorize-verse'],
    ['q3', 'practice-gratitude'],
    ['qc', 'circle-prayed'],
  ] as const)('%s finishes the %s quest', (id, quest) => {
    expect(finishGuided(id, {}, DEFAULT_PASSAGE, noon).completed).toBe(true)
    expect(getQuestState().done).toEqual([quest])
    expect(getTodayState().done).toEqual([]) // quests are not Today goals
  })

  it('a quest finished two ways is still one quest, so the crate count never double counts', () => {
    finishGuided('q1', {}, DEFAULT_PASSAGE, noon)
    finishGuided('q1', {}, DEFAULT_PASSAGE, noon)
    expect(getQuestState().done).toEqual(['answer-question'])
  })
})

describe('what another phone finished', () => {
  const heard = (day: string, done: string[]) => heardSessions({ day, done, progress: [] }, noon)

  it('finishes the quest here too, once, and queues nothing for the server', () => {
    heard('2026-12-19', ['q2', 'pray', 'later-version'])
    heard('2026-12-19', ['q2'])
    expect(getQuestState().done).toEqual(['memorize-verse'])
    expect(getSessionState()).toMatchObject({ done: ['q2', 'pray'], pending: [] })
  })

  it('closes a card that an earlier version left open: session known, quest not', () => {
    finishGuided('q2', {}, DEFAULT_PASSAGE, noon)
    bindQuestStore(null)
    bindQuestStore('u1') // nothing saved
    expect(getQuestState().done).toEqual([])
    heard('2026-12-19', ['q2'])
    expect(getQuestState().done).toEqual(['memorize-verse'])
  })

  it('leaves today alone when the answer is about another day', () => {
    heard('2026-12-18', ['q2'])
    expect(getQuestState().done).toEqual([])
  })
})

describe('a quest finished outside its session', () => {
  it.each([
    ['Luke 2 in the reader', 'q0', () => questEvents.chapterRead('LUK', 2)],
    ['the question of a study day', 'q1', () => questEvents.questionAnswered()],
  ] as const)('%s tells the server too, once, so its seed arrives', (_, id, finish) => {
    expect(finish()).toBe(true)
    expect(finish()).toBe(false)
    expect(getSessionState().pending.map((p) => p.id)).toEqual([id])
    finishGuided(id, {}, DEFAULT_PASSAGE, noon)
    expect(getSessionState().pending).toHaveLength(1)
  })

  it('another chapter sends none', () => {
    questEvents.chapterRead('LUK', 3)
    expect(getSessionState().pending).toEqual([])
  })
})

describe('the read session and the Study plan day', () => {
  const planDay6 = () => {
    startReadingPlan('psalms-30', noon)
    applyServerReading({
      ...emptyBase(),
      plans: { 'psalms-30': { active: true, startedOn: '2026-12-13', completed: [1, 2, 3, 4, 5] } },
    })
  }

  it('finishing `read` checks off today’s plan day, logs the chapter and finishes the Read goal', () => {
    planDay6()
    const r = finishGuided(
      'read',
      { line: 'Thou art with me.' },
      { book: 'PSA', chapter: 23 },
      noon,
    )
    expect(viewOf(getReadingState()).log).toHaveLength(1)
    expect(r.plan).toMatchObject({ day: 6 })
    expect(viewOf(getReadingState()).plans['psalms-30'].completed).toContain(6)
    expect(getTodayState().done).toEqual(['read'])
    expect(getQuestState().readDays).toEqual(['2026-12-19']) // counts toward "Read the Word 5 days"
  })

  it('a passage that is not the plan day finishes the goal but not the plan', () => {
    planDay6()
    const r = finishGuided('read', {}, { book: 'JHN', chapter: 3 }, noon)
    expect(r.plan).toBeNull()
    expect(viewOf(getReadingState()).log).toHaveLength(1)
    expect(viewOf(getReadingState()).plans['psalms-30'].completed).toEqual([1, 2, 3, 4, 5])
  })

  it('finishing the plan day in Study (the reader) finishes the `read` session too, once', () => {
    setReadTarget({ book_id: 'PSA', chapter: 23 })
    expect(todayEvents.chapterRead('PSA', 22)).toBe(false)
    expect(getSessionState().done).toEqual([])
    expect(todayEvents.chapterRead('PSA', 23)).toBe(true)
    expect(getSessionState().done).toEqual(['read'])
    expect(todayEvents.chapterRead('PSA', 23)).toBe(false)
    readFinishedInStudy(noon)
    expect(getSessionState().pending).toHaveLength(1) // queued once for the server
  })

  it('finishing the read session first leaves the reader a no-op for the same chapter', () => {
    setReadTarget({ book_id: 'PSA', chapter: 23 })
    finishGuided('read', {}, { book: 'PSA', chapter: 23 })
    expect(todayEvents.chapterRead('PSA', 23)).toBe(false)
    expect(getSessionState().pending).toHaveLength(1)
  })
})
