import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockDisk: Record<string, string> = {}
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockDisk[k] ?? null,
  setItem: (k: string, v: string) => void (mockDisk[k] = v),
}))

import { classicContent } from '../../jest.content'
import {
  dailyFor,
  EVERGREEN_DAYS,
  EVERGREEN_WEEKS,
  parseContent,
  weeklyFor,
  type ContentRows,
} from './content'
import {
  bindQuestStore,
  completeDaily,
  getContent,
  getDaily,
  getQuestState,
  readChapter,
  refreshQuests,
  setContent,
} from './quest-store'
import { getScript, passageCards, validateScript, type SessionId } from './session-scripts'
import { finishGuided } from './session-events'
import { bindSessionStore, getSessionState } from './session-store'

const { readFileSync } = jest.requireActual<{ readFileSync: (p: string, e: string) => string }>(
  'node:fs',
)
const NONE: ContentRows = { daily: [], weekly: [] }
const EMPTY = parseContent(null)
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h)
const titles = (qs: { title: string }[]) => qs.map((q) => q.title)
const row = (over: object = {}) => ({
  ...(classicContent(at(2027, 1, 4)).daily[0] as Record<string, unknown>),
  ...over,
})

beforeEach(() => {
  setContent(NONE)
  bindQuestStore(null)
  bindQuestStore('u1', at(2026, 12, 28))
  bindSessionStore(null)
  bindSessionStore('u1', at(2026, 12, 28))
})

describe('evergreen: nothing is scheduled', () => {
  it('has seven different days, each with all four quests and sessions that work', () => {
    expect(EVERGREEN_DAYS).toHaveLength(7)
    expect(new Set(EVERGREEN_DAYS.map((d) => titles(d.quests).join())).size).toBe(7)
    for (const d of EVERGREEN_DAYS) {
      expect(new Set(d.quests.map((q) => q.id)).size).toBe(4)
      for (const [id, s] of Object.entries(d.scripts)) expect(validateScript(id, s)).toEqual([])
      if (d.scripts.q0) expect(passageCards(d.passage)).toHaveLength(3) // "Three short pieces"
    }
  })

  it('turns by date, the same for everyone, and starts over after a week', () => {
    const on = (day: string) => titles(dailyFor(EMPTY, day).quests)
    expect(on('2026-12-27')).toContain('Read Luke 2')
    expect(on('2026-12-28')).toEqual([
      'Answer one question',
      'Read Psalm 23',
      'Practice gratitude',
      'Memorize John 3:16',
    ])
    expect(on('2027-01-04')).toEqual(on('2026-12-28'))
    expect(on('2020-02-02')).toContain('Read Luke 2')
  })

  it('has four weeks, and the server counts by the same ones', () => {
    const sql = readFileSync(
      '../../supabase/migrations/20261227130000_content_schedule.sql',
      'utf8',
    )
    const inSql = JSON.parse(/\('(\[\s+\[[\s\S]+?\])'::jsonb\)/.exec(sql)![1])
    expect(inSql).toEqual(
      EVERGREEN_WEEKS.map((w) => w.map((q) => ({ kind: q.id, target: q.target }))),
    )
    const on = (week: string) => titles(weeklyFor(EMPTY, week, true))
    expect(on('2026-12-27')).toEqual([
      'Read the Word 5 days',
      'Pray 3 times',
      'Light the Circle fire 5 nights',
    ])
    expect(on('2027-01-03')).toContain('Practice gratitude 4 days')
    expect(on('2027-01-24')).toEqual(on('2026-12-27'))
    expect(on('2026-12-20')).toEqual(on('2026-12-27'))
  })

  it('without a circle of two the fire is a quest for one, never one the week has already', () => {
    for (const week of ['2026-12-27', '2027-01-03', '2027-01-10', '2027-01-17']) {
      const solo = weeklyFor(EMPTY, week, false)
      expect(solo.map((q) => q.id)).not.toContain('circle-fire')
      expect(new Set(solo.map((q) => q.id)).size).toBe(3)
    }
    expect(titles(weeklyFor(EMPTY, '2026-12-27', false))[2]).toBe('Practice gratitude 5 days')
    expect(titles(weeklyFor(EMPTY, '2027-01-03', false))[2]).toBe('Answer one question 4 days')
  })
})

describe('published rows', () => {
  it('are the quests of their day and week; a passage changes the read session', () => {
    const c = parseContent({
      daily: [row({ passage: 'JHN.3', script: null })],
      weekly: [
        {
          week: '2027-01-03',
          quests: [
            { kind: 'pray', target: 2, title: 'Pray twice' },
            { kind: 'verse', target: 1, title: 'One verse' },
            { kind: 'read-word', target: 7, title: 'Every day' },
          ],
        },
      ],
    })
    const d = dailyFor(c, '2027-01-04')
    expect(d.passage).toEqual({ book: 'JHN', chapter: 3 })
    expect(d.scripts.q0?.steps[0]).toMatchObject({ cards: 'passage', sub: undefined })
    expect(titles(weeklyFor(c, '2027-01-03', false))).toEqual([
      'Pray twice',
      'One verse',
      'Every day',
    ])
    expect(dailyFor(c, '2027-01-05')).toBe(dailyFor(EMPTY, '2027-01-05'))
  })

  it.each([
    ['a passage that does not exist', { passage: 'PSA.151' }],
    ['a book that does not exist', { passage: 'ABC.1' }],
    ['a quest this version does not know', { quests: [{ kind: 'dance', title: 'Dance' }] }],
    ['no quests', { quests: null }],
  ])('fall back to the evergreen day: %s', (_, over) => {
    const c = parseContent({ daily: [row(over)], weekly: [] })
    expect(dailyFor(c, '2027-01-04')).toBe(dailyFor(EMPTY, '2027-01-04'))
  })

  it('a script this version cannot play leaves the bundled session', () => {
    const c = parseContent({
      daily: [row({ script: { quest: 'verse', steps: [{ type: 'dance' }] } })],
      weekly: [{ week: '2027-01-03', quests: 'x' }, null],
    })
    expect(dailyFor(c, '2027-01-04').scripts).toEqual({})
    expect(weeklyFor(c, '2027-01-03', true)).toBe(weeklyFor(EMPTY, '2027-01-03', true))
    for (const junk of ['x', [], { daily: 1 }]) expect(parseContent(junk)).toEqual(EMPTY)
  })

  it('docs/content.md: every row to copy can be read, and its script is played', () => {
    const md = readFileSync('../../docs/content.md', 'utf8')
    const json = [...md.matchAll(/```json\n([\s\S]+?)```/g)].map((m) => JSON.parse(m[1]))
    const [quests, script, week] = json
    const c = parseContent({
      daily: [{ day: '2027-01-04', quests, passage: 'PSA.23', script }],
      weekly: [{ week: '2027-01-03', quests: week }],
    })
    const d = dailyFor(c, '2027-01-04')
    expect(d).not.toBe(dailyFor(EMPTY, '2027-01-04'))
    expect(d.scripts.q1?.steps).toEqual(script.steps)
    expect(c.weekly['2027-01-03']).toHaveLength(3)
  })
})

describe('on the phone', () => {
  it('kept rows are there on the next start, and used on their day without a connection', () => {
    setContent({ daily: [row({ passage: 'JHN.3' })], weekly: [] })
    jest.resetModules()
    const again = require('./quest-store') as typeof import('./quest-store')
    expect(again.getDaily(at(2027, 1, 4)).passage).toEqual({ book: 'JHN', chapter: 3 })
    expect(again.getDaily(at(2027, 1, 5)).passage).toEqual(getDaily(at(2027, 1, 5)).passage)
  })

  it('new titles at midnight and on Sunday at 18:00, with progress at zero, also after days away', () => {
    const shown = () => {
      const s = getQuestState()
      return [
        titles(dailyFor(getContent(), s.day).quests)[0],
        titles(weeklyFor(getContent(), s.week, true))[0],
        s.done.length,
        s.gratitudeDays.length,
      ]
    }
    const sat = at(2027, 1, 2, 23)
    refreshQuests(sat)
    completeDaily('practice-gratitude', sat)
    expect(shown()).toEqual(['Memorize a verse', 'Read the Word 5 days', 1, 1])
    refreshQuests(at(2027, 1, 3, 0))
    expect(shown()).toEqual(['Read Luke 2', 'Read the Word 5 days', 0, 1])
    refreshQuests(at(2027, 1, 3, 18))
    expect(shown()).toEqual(['Read Luke 2', 'Practice gratitude 4 days', 0, 0])
    completeDaily('practice-gratitude', at(2027, 1, 3, 19))
    refreshQuests(at(2027, 1, 12, 9))
    expect(shown()).toEqual(['Memorize a verse', 'Read the Word 5 days', 0, 0])
  })

  it('the chapter of the day finishes the read quest, any other only counts for the week', () => {
    const mon = at(2026, 12, 28)
    expect(readChapter('LUK', 2, mon)).toBe(false)
    expect(readChapter('PSA', 23, mon)).toBe(true)
    expect(getQuestState()).toMatchObject({ done: ['read-luke-2'], readDays: ['2026-12-28'] })
  })

  it('a session gets today’s script, and one begun before midnight counts for its own day', () => {
    jest.useFakeTimers({ now: at(2026, 12, 28) })
    expect(getScript('q2').steps[0]).toMatchObject({ cards: ['JHN.3.16'] })
    jest.setSystemTime(at(2026, 12, 29))
    expect(getScript('q2').steps[0]).toMatchObject({ cards: ['PSA.23.1'] })
    const p = { book: 'PSA', chapter: 23 }
    const late = (id: SessionId) =>
      finishGuided(id, {}, p, new Date(2026, 11, 29, 0, 1), '2026-12-28').completed
    expect(late('q2')).toBe(true)
    refreshQuests()
    expect(getQuestState().done).toEqual([])
    expect(getSessionState().done).toEqual([])
    expect(getSessionState().pending).toEqual([{ day: '2026-12-28', id: 'q2', ctx: {} }])
    expect(late('pray')).toBe(true) // a goal is the same every day: it counts for today, as before
    expect(getSessionState().done).toEqual(['pray'])
    expect(getQuestState().prayDays).toEqual(['2026-12-29']) // and for the weekly prayers
    jest.useRealTimers()
  })
})
