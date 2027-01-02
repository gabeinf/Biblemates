import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockDisk: Record<string, string> = {}
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockDisk[k] ?? null,
  setItem: (k: string, v: string) => void (mockDisk[k] = v),
}))

import { classicContent } from '../../jest.content'
import {
  dailyFor,
  DAYS_AHEAD,
  EVERGREEN_WEEKS,
  lastDay,
  noteDay,
  PASSAGES,
  parseContent,
  weeklyFor,
  type Content,
  type ContentRows,
} from './content'
import {
  bindQuestStore,
  completeDaily,
  getContent,
  getDaily,
  getQuestState,
  openCrate,
  readChapter,
  refreshQuests,
  setContent,
} from './quest-store'
import {
  bundledSource,
  getScript,
  passageCards,
  passageLabel,
  validateScript,
  type SessionId,
} from './session-scripts'
import { finishGuided } from './session-events'
import { bindSessionStore, getSessionState } from './session-store'

const { readFileSync } = jest.requireActual<{ readFileSync: (p: string, e: string) => string }>(
  'node:fs',
)
const NONE: ContentRows = { daily: [], weekly: [] }
const EMPTY = parseContent(null)
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h)
const days = (from: string, n: number) =>
  Array.from({ length: n }, (_, i) =>
    new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10),
  )
const titles = (qs: { title: string }[]) => qs.map((q) => q.title)
const row = (over: object = {}) => ({
  ...(classicContent(at(2027, 1, 4)).daily[0] as Record<string, unknown>),
  ...over,
})

beforeEach(() => {
  for (const k in mockDisk) delete mockDisk[k]
  setContent(NONE)
  bindQuestStore(null)
  bindQuestStore('u1', at(2026, 12, 28))
  bindSessionStore(null)
  bindSessionStore('u1', at(2026, 12, 28))
})

describe('evergreen: nothing is scheduled', () => {
  const on = (c: Content, day: string) => titles(dailyFor(c, day).quests)
  /** The days of somebody who opens the app on each of them. */
  const live = (from: string, n: number, daily: unknown[] = []) => {
    let c = parseContent({ daily, weekly: [] })
    return days(from, n).map((day) => {
      const shown = dailyFor(c, day)
      c = { ...c, had: noteDay(c, day) }
      expect(dailyFor(c, day)).toBe(shown) // remembering it does not change it
      expect(noteDay(c, day)).toBe(c.had)
      return { day, shown, key: passageLabel(shown.passage) }
    })
  }

  it('every chapter it can pick is there once, fits a quest, and plays', () => {
    expect(new Set(PASSAGES.map(passageLabel)).size).toBe(PASSAGES.length)
    expect(PASSAGES.length).toBeGreaterThan(60)
    for (const p of PASSAGES.slice(1)) {
      // Luke 2, the first, has a session of its own
      expect(passageCards(p).length).toBeGreaterThan(0)
      expect(passageCards(p).length).toBeLessThanOrEqual(6)
    }
    for (const { shown } of live('2026-12-27', 30)) {
      expect(new Set(shown.quests.map((q) => q.id)).size).toBe(4)
      for (const [id, s] of Object.entries(shown.scripts)) expect(validateScript(id, s)).toEqual([])
    }
  })

  it('a set is there for two days; a phone without a past takes the turn of the calendar', () => {
    expect(on(EMPTY, '2026-12-27')).toContain('Read Luke 2')
    expect(on(EMPTY, '2026-12-28')).toEqual(on(EMPTY, '2026-12-27'))
    expect(on(EMPTY, '2026-12-29')).toEqual([
      'Answer one question',
      'Read Psalm 23',
      'Practice gratitude',
      'Memorize John 3:16',
    ])
    expect(on(EMPTY, '2026-12-30')).toEqual(on(EMPTY, '2026-12-29'))
    expect(on(EMPTY, '2026-12-31')).not.toEqual(on(EMPTY, '2026-12-29'))
    expect(on(EMPTY, '2020-02-02')).toContain('Read Luke 2')
  })

  it('no chapter comes back within 60 days, also in a year, and around scheduled ones', () => {
    // every third day is scheduled, with chapters the app would pick too
    const daily = days('2027-01-01', 400)
      .filter((_, i) => i % 3 === 0 && i < 190)
      .map((day, i) => row({ day, passage: `PSA.${PASSAGES[PASSAGES.length - 1 - i].chapter}` }))
    for (const rows of [[], daily]) {
      const last: Record<string, number> = {}
      live('2027-01-01', 400, rows).forEach(({ key, day }, i) => {
        const own = !rows.some((x) => [day, days(day, 1)[0]].includes(String(x.day)))
        if (own && last[key] !== undefined && last[key] < i - 1)
          expect({ key, day, ago: i - last[key] > 60 }).toEqual({ key, day, ago: true })
        last[key] = i
      })
    }
  })

  it('takes what the player has not had, and then what was longest ago', () => {
    const all = PASSAGES.map((p) => `${p.book}.${p.chapter}`)
    const had = Object.fromEntries(
      days('2026-09-01', all.length).map((d, i) => [d, `${all[i]}|sheep|PSA.23.1|*`]),
    )
    const pick = (h: Record<string, string>) => dailyFor({ ...EMPTY, had: h }, '2027-01-15')
    expect(passageLabel(pick(had).passage)).toBe('Luke 2') // had first
    const { [Object.keys(had)[40]]: _, ...missing } = had
    expect(pick(missing).passage).toEqual(PASSAGES[40]) // never had
    expect(pick(had).scripts.q1?.steps[0].title).toBe('Luke 2:8-11')
    expect(pick(had).scripts.q2?.steps[0]).toMatchObject({ cards: ['JHN.3.16'] })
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
  it('name the kind of the lesson; one this version has no word for is left out', () => {
    const kind = (k: unknown) =>
      dailyFor(parseContent({ daily: [row({ kind: k })] }), '2027-01-04').kind
    expect(kind('Meet God')).toBe('Meet God')
    expect(kind('Dance')).toBeNull()
    expect(kind(undefined)).toBeNull()
  })

  it('are the quests of their day and week; a passage changes the read session', () => {
    const c = parseContent({
      daily: [row({ passage: 'JHN.3' })],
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
    expect(dailyFor(c, '2027-01-06')).toBe(dailyFor(EMPTY, '2027-01-06'))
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

  it('a session this version cannot play leaves the bundled one, alone', () => {
    const session = (id: SessionId, quest?: string) => ({ ...bundledSource.get(id)!, quest })
    const c = parseContent({
      daily: [
        row({
          scripts: [
            { quest: 'verse', steps: [{ type: 'dance' }] },
            null,
            session('q3', 'gratitude'),
            { ...session('q1', 'question'), steps: session('q2').steps },
          ],
          goals: {
            read: { title: 'Read', tag: 'Now' },
            pray: { title: 'Pray now', tag: 'Now', session: { steps: [] } },
            love: { title: 'Be kind', tag: 'Later', session: session('love') },
          },
        }),
      ],
      weekly: [{ week: '2027-01-03', quests: 'x' }, null],
    })
    const d = dailyFor(c, '2027-01-04')
    expect(Object.keys(d.scripts).sort()).toEqual(['love', 'q1', 'q3'])
    expect(d.scripts.love).toMatchObject({ from: 'today', goal: 'love' })
    expect(d.goals).toEqual({
      pray: { title: 'Pray now', tag: 'Now' },
      love: { title: 'Be kind', tag: 'Later' },
    })
    expect(weeklyFor(c, '2027-01-03', true)).toBe(weeklyFor(EMPTY, '2027-01-03', true))
    for (const junk of ['x', [], { daily: 1 }]) expect(parseContent(junk)).toEqual(EMPTY)
  })

  it('docs/content.md: every row to copy can be read, and its script is played', () => {
    const md = readFileSync('../../docs/content.md', 'utf8')
    const json = [...md.matchAll(/```json\n([\s\S]+?)```/g)].map((m) => JSON.parse(m[1]))
    const [quests, scripts, goals] = json.filter((b) => b[0]?.type !== 'story')
    const week = json.find((b) => b[0]?.target)
    const c = parseContent({
      daily: [{ day: '2027-01-04', quests, passage: 'PSA.23', scripts, goals }],
      weekly: [{ week: '2027-01-03', quests: week }],
    })
    const d = dailyFor(c, '2027-01-04')
    expect(d).not.toBe(dailyFor(EMPTY, '2027-01-04'))
    expect(d.scripts.q1?.steps).toEqual(scripts[0].steps)
    expect(d.goals).toEqual(goals)
    expect(c.weekly['2027-01-03']).toHaveLength(3)
  })

  it('the first month: fourteen days without a gap, two weeks, and every session can be played', () => {
    const sql = readFileSync('../../supabase/content/2027-01.sql', 'utf8')
    const daily = [
      ...sql.matchAll(
        /\('([\d-]+)', '([\w.]+)',\n {4}'(\[[^']+\])',\n {4}'(\[[^']+\])',\n {4}(?:'([^']+)'|null)\)/g,
      ),
    ].map(([, day, passage, quests, scripts, goals]) => ({
      day,
      passage,
      quests: JSON.parse(quests),
      scripts: JSON.parse(scripts),
      goals: goals ? JSON.parse(goals) : null,
    }))
    const weeks = [...sql.matchAll(/\('([\d-]+)', '(\[[^']+\])'\)/g)].map(([, week, quests]) => ({
      week,
      quests: JSON.parse(quests),
    }))
    const c = parseContent({ daily, weekly: weeks })
    expect(Object.keys(c.weekly)).toEqual(['2027-01-03', '2027-01-10'])
    const seen = days('2027-01-04', 14).map((d) => dailyFor(c, d))
    expect(new Set(seen).size).toBe(7)
    expect(seen.every((d, i) => d !== dailyFor(EMPTY, days('2027-01-04', 14)[i]))).toBe(true)
    for (const row of daily) {
      const d = dailyFor(c, row.day)
      expect(d.scripts.q1?.steps).toEqual(row.scripts[0].steps) // left out if it could not be played
      expect(d.scripts.q2?.steps).toEqual(row.scripts[1].steps)
      expect(d.quests[row.quests.findIndex((q: { kind: string }) => q.kind === 'read')].title).toBe(
        `Read ${passageLabel(d.passage)}`,
      )
      expect(Object.keys(d.goals)).toHaveLength(row.goals ? 2 : 0)
    }
  })

  it('the example of the migration has everything, and all of it can be played', () => {
    const sql = readFileSync(
      '../../supabase/migrations/20261228120000_content_two_days.sql',
      'utf8',
    )
    const [quests, scripts, goals] = [...sql.matchAll(/^ {2}'([[{][\s\S]+?[\]}])',/gm)].map((m) =>
      JSON.parse(m[1]),
    )
    const c = parseContent({
      daily: [{ day: '2027-01-04', quests, passage: 'PSA.23', scripts, goals }],
    })
    const d = dailyFor(c, '2027-01-04')
    expect(Object.keys(d.scripts).sort()).toEqual(['love', 'pray', 'q0', 'q1', 'q2', 'q3'])
    expect(d.scripts.q0?.quest).toBe('read-luke-2')
    // the app's own words of the time; `love` and `q3` have since learned to ask for the player's, and `pray` has tags
    for (const id of ['q1', 'q2'] as const) expect(d.scripts[id]).toEqual(bundledSource.get(id))
    expect(d.scripts.pray?.steps.map((x) => x.type)).toEqual(['pick', 'pick', 'hold'])
  })
})

describe('a row counts for two days', () => {
  const plan = (...on: string[]) =>
    parseContent({ daily: on.map((day) => row({ day, passage: `PSA.${Number(day.slice(8))}` })) })
  /** The psalm of each day from `day` on, which is the date of its row; '-' for an evergreen day. A `!` changes at midnight. */
  const shown = (c: ReturnType<typeof plan>, day: string, n: number) =>
    days(day, n)
      .map((d) => {
        const set = dailyFor(c, d)
        return (set === dailyFor(EMPTY, d) ? '-' : set.passage.chapter) + (lastDay(c, d) ? '!' : '')
      })
      .join(' ')

  it('its day and the next, then the next row', () => {
    expect(shown(plan('2027-01-04', '2027-01-06'), '2027-01-04', 4)).toBe('4 4! 6 6!')
  })
  it('until a row on the following day', () => {
    expect(shown(plan('2027-01-04', '2027-01-05'), '2027-01-04', 3)).toBe('4! 5 5!')
  })
  it('a gap has evergreen sets in their own turn', () => {
    // their pairs begin on 01-02, 01-04, 01-06 …: a row in the middle of one does not shift them
    expect(shown(plan('2027-01-04', '2027-01-09'), '2027-01-02', 9)).toBe('- -! 4 4! - -! -! 9 9!')
  })
  it('over a new year, a leap day and the nights the clocks change', () => {
    expect(shown(plan('2026-12-31'), '2026-12-31', 2)).toBe('31 31!')
    expect(shown(plan('2028-02-28'), '2028-02-28', 2)).toBe('28 28!')
    expect(shown(plan('2027-03-14', '2027-03-28'), '2027-03-14', 2)).toBe('14 14!')
    expect(shown(plan('2027-03-28'), '2027-03-28', 2)).toBe('28 28!')
  })

  it('on both sides of UTC the server hands out every row a phone needs', () => {
    const sql = readFileSync(
      '../../supabase/migrations/20261228120000_content_two_days.sql',
      'utf8',
    )
    const [, back, ahead] = /current_date - (\d) and current_date \+ (\d)/.exec(sql)!.map(Number)
    const HOUR = 3_600_000
    const day = (ms: number) => Math.floor(ms / (24 * HOUR))
    for (let zone = -12; zone <= 14; zone++)
      for (let hour = 0; hour < 24; hour++) {
        const now = Date.UTC(2027, 0, 4, hour)
        const local = day(now + zone * HOUR)
        expect(local - 1).toBeGreaterThanOrEqual(day(now) - back)
        expect(local + 1).toBeLessThanOrEqual(day(now) + ahead) // tomorrow, offline
      }
    expect(ahead).toBe(DAYS_AHEAD)
  })
})

describe('on the phone', () => {
  it('kept rows are there on the next start, and used on their day without a connection', () => {
    setContent({ daily: [row({ passage: 'JHN.3' })], weekly: [] })
    jest.resetModules()
    const again = require('./quest-store') as typeof import('./quest-store')
    expect(again.getDaily(at(2027, 1, 4)).passage).toEqual({ book: 'JHN', chapter: 3 })
    expect(again.getDaily(at(2027, 1, 5)).passage).toEqual({ book: 'JHN', chapter: 3 })
    expect(again.getDaily(at(2027, 1, 6)).passage).toEqual(getDaily(at(2027, 1, 6)).passage)
  })

  it('the same quests are open again on the second day and pay again, never twice on one day', () => {
    setContent({ daily: [row({ passage: 'JHN.3' })], weekly: [] })
    const psalm = { book: 'PSA', chapter: 23 }
    const finish = (d: Date) => {
      jest.useFakeTimers({ now: d })
      refreshQuests()
      const r = (['q1', 'q3'] as const).map((id) => finishGuided(id, {}, psalm, d).completed)
      return [...r, openCrate(0, d)]
    }
    expect(finish(at(2027, 1, 4, 9))).toEqual([true, true, true])
    expect(finish(at(2027, 1, 4, 23))).toEqual([false, false, false])
    // published late, on the second day: other words for quests that are done stay done
    expect(finish(at(2027, 1, 5, 0))).toEqual([true, true, true])
    setContent({ daily: [row(), row({ day: '2027-01-05', passage: 'PSA.5' })], weekly: [] })
    expect(getDaily(at(2027, 1, 5)).passage).toEqual({ book: 'PSA', chapter: 5 })
    expect(finish(at(2027, 1, 5, 12))).toEqual([false, false, false])
    expect(getQuestState().done).toEqual(['answer-question', 'practice-gratitude'])
    expect(getQuestState().pending.map((p) => p.day)).toEqual(['2027-01-04', '2027-01-05'])
    expect(getSessionState().pending.map((p) => `${p.day} ${p.id}`)).toEqual([
      '2027-01-04 q1',
      '2027-01-04 q3',
      '2027-01-05 q1',
      '2027-01-05 q3',
    ])
    jest.useRealTimers()
  })

  it('a row that is published late, on its second day, counts for what is left of it', () => {
    const tue = at(2027, 1, 5)
    expect(getDaily(tue).passage).toEqual(dailyFor(EMPTY, '2027-01-05').passage)
    setContent({ daily: [row({ passage: 'JHN.3' })], weekly: [] })
    expect(getDaily(tue).passage).toEqual({ book: 'JHN', chapter: 3 })
    expect(getDaily(at(2027, 1, 6)).passage).toEqual(dailyFor(EMPTY, '2027-01-06').passage)
  })

  it('a scheduled goal has its own session', () => {
    jest.useFakeTimers({ now: at(2027, 1, 5) })
    const love = { ...bundledSource.get('love')!, done: ['Kind', 'Well done.'] }
    const goals = { love: { title: 'Be kind', tag: 'Later', session: love } }
    setContent({ daily: [row({ goals })], weekly: [] })
    expect(getScript('love').done[0]).toBe('Kind')
    expect(getScript('pray')).toBe(bundledSource.get('pray'))
    jest.setSystemTime(at(2027, 1, 6))
    expect(getScript('love')).toBe(bundledSource.get('love'))
    jest.useRealTimers()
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
    expect(shown()).toEqual(['Practice gratitude', 'Read the Word 5 days', 1, 1])
    refreshQuests(at(2027, 1, 3, 0))
    expect(shown()).toEqual(['Practice gratitude', 'Read the Word 5 days', 0, 1]) // the second day
    refreshQuests(at(2027, 1, 3, 18))
    expect(shown()).toEqual(['Practice gratitude', 'Practice gratitude 4 days', 0, 0])
    completeDaily('practice-gratitude', at(2027, 1, 3, 19))
    refreshQuests(at(2027, 1, 12, 9))
    expect(shown()).toEqual(['Answer one question', 'Read the Word 5 days', 0, 0])
  })

  it('the chapter of the day finishes the read quest, any other only counts for the week', () => {
    const tue = at(2026, 12, 29)
    expect(readChapter('LUK', 2, tue)).toBe(false)
    expect(readChapter('PSA', 23, tue)).toBe(true)
    expect(getQuestState()).toMatchObject({ done: ['read-luke-2'], readDays: ['2026-12-29'] })
  })

  it('a session gets today’s script, and one begun before midnight counts for its own day', () => {
    jest.useFakeTimers({ now: at(2026, 12, 30) })
    expect(getScript('q2').steps[0]).toMatchObject({ cards: ['JHN.3.16'] })
    refreshQuests()
    jest.setSystemTime(at(2026, 12, 31))
    expect(getScript('q2').steps[0]).toMatchObject({ cards: ['PSA.23.1'] })
    const p = { book: 'PSA', chapter: 23 }
    const late = (id: SessionId) =>
      finishGuided(id, {}, p, new Date(2026, 11, 31, 0, 1), '2026-12-30').completed
    expect(late('q2')).toBe(true)
    refreshQuests()
    expect(getQuestState().done).toEqual([])
    expect(getSessionState().done).toEqual([])
    expect(getSessionState().pending).toEqual([{ day: '2026-12-30', id: 'q2', ctx: {} }])
    expect(late('pray')).toBe(true) // a goal is the same every day: it counts for today, as before
    expect(getSessionState().done).toEqual(['pray'])
    expect(getQuestState().prayDays).toEqual(['2026-12-31']) // and for the weekly prayers
    jest.useRealTimers()
  })
})
