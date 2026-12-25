import { describe, expect, it, jest } from '@jest/globals'
import {
  SEEDS_PER_READING,
  activePlanId,
  applyOp,
  dropOp,
  emptyReading,
  mergeServer,
  parseReading,
  pendingFirsts,
  pendingSeeds,
  pushRecent,
  readChapter,
  readStamps,
  readingDone,
  setHighlight,
  setNote,
  settleOp,
  startPlan,
  todaysReading,
  verseKey,
  viewOf,
  weekStrip,
  type Base,
  type ReadingState,
} from './reading-state'

const { readFileSync } = jest.requireActual('fs') as {
  readFileSync: (path: string, enc: string) => string
}
const sql = readFileSync('../../supabase/migrations/20261219140000_study_reading.sql', 'utf8')
const MON = new Date(2026, 11, 14, 9) // Monday 14 Dec 2026
const day = (n: number) => new Date(2026, 11, 14 + n, 9)

/** A user on day 6 of the Psalms plan (days 1 to 5 done), as the lab opens. */
function onDaySix(): ReadingState {
  let s = startPlan(emptyReading(), 'psalms-30', MON)
  const base: Base = {
    ...viewOf(s),
    plans: { 'psalms-30': { active: true, startedOn: '2026-12-09', completed: [1, 2, 3, 4, 5] } },
  }
  s = { ...s, base, outbox: [] }
  return s
}

describe('seeds', () => {
  it('pays what the SQL pays', () => {
    expect(sql).toContain(`values (uid, ${SEEDS_PER_READING}, 'study'`)
    expect(sql).toContain(`return case when found then ${SEEDS_PER_READING} else 0 end;`)
  })
})

describe('reading a chapter', () => {
  it('pays once: a double tap, a reopen and a replay are no-ops', () => {
    const first = readChapter(emptyReading(), 'JHN', 3, MON)
    expect(first.paid).toBe(true)
    expect(pendingSeeds(first.state)).toBe(15)
    const again = readChapter(first.state, 'JHN', 3, MON) // double tap
    expect(again.paid).toBe(false)
    expect(again.state).toBe(first.state) // nothing new was queued
    const reopened = readChapter(parseReading(JSON.stringify(first.state)), 'JHN', 3, MON) // relaunch, reopen
    expect(reopened.paid).toBe(false)
    expect(pendingSeeds(reopened.state)).toBe(15)
  })

  it('knows the first chapter of each day, which is all that pays once there are gifts', () => {
    const first = readChapter(emptyReading(), 'JHN', 3, MON)
    expect(first.first).toBe(true)
    expect(pendingFirsts(first.state)).toBe(1)
    expect(pendingFirsts(first.state, '2026-12-14')).toBe(0) // a study day took it
    const second = readChapter(first.state, 'JHN', 4, MON)
    expect(second).toMatchObject({ paid: true, first: false })
    expect(pendingFirsts(second.state)).toBe(1)
    const settled = settleOp(second.state, second.state.outbox[0].id)
    expect(pendingFirsts(settled)).toBe(0) // the server has that day's
    const next = readChapter(settled, 'JHN', 3, day(1))
    expect(next.first).toBe(true)
    expect(pendingFirsts(next.state)).toBe(1)
  })

  it('pays again for the same chapter the next day, and for another chapter the same day', () => {
    let s = readChapter(emptyReading(), 'JHN', 3, MON).state
    s = readChapter(s, 'JHN', 4, MON).state
    s = readChapter(s, 'JHN', 3, day(1)).state
    expect(pendingSeeds(s)).toBe(45)
    expect(viewOf(s).chapters).toBe(3)
  })

  it('counts a reading toward the streak days and the week strip', () => {
    const s = readChapter(emptyReading(), 'JHN', 3, day(2)).state // Wednesday
    expect(readStamps(viewOf(s))).toEqual(['2026-12-16T12:00:00'])
    const week = weekStrip(viewOf(s), day(2))
    expect(week.done).toBe(1)
    expect(week.days.map((d) => d.state)).toEqual([
      'none',
      'none',
      'done',
      'future',
      'future',
      'future',
      'future',
    ])
    expect(weekStrip(viewOf(emptyReading()), day(2)).days[2].state).toBe('today')
  })

  it('is done once logged today, not before', () => {
    const s = readChapter(emptyReading(), 'JHN', 3, MON).state
    expect(readingDone(viewOf(emptyReading()), 'JHN', 3, MON)).toBe(false)
    expect(readingDone(viewOf(s), 'JHN', 3, MON)).toBe(true)
    expect(readingDone(viewOf(s), 'JHN', 3, day(1))).toBe(false)
  })
})

describe('plan days', () => {
  it('has no reading until a plan is active, then today is day 1', () => {
    expect(todaysReading(viewOf(emptyReading()), MON)).toBeNull()
    const s = startPlan(emptyReading(), 'psalms-30', MON)
    expect(activePlanId(viewOf(s))).toBe('psalms-30')
    expect(todaysReading(viewOf(s), MON)).toMatchObject({
      day: 1,
      doneToday: false,
      passage: { bookId: 'PSA', chapter: 1 },
    })
  })

  it('finishes day 6 with Psalm 23, once, and the card turns to "done today"', () => {
    const s0 = onDaySix()
    expect(todaysReading(viewOf(s0), MON)).toMatchObject({
      day: 6,
      passage: { chapter: 23 },
      doneToday: false,
    })
    const r = readChapter(s0, 'PSA', 23, MON)
    expect(r.paid).toBe(true)
    expect(r.finished).toMatchObject({ day: 6 })
    const v = viewOf(r.state)
    expect(v.plans['psalms-30'].completed).toEqual([1, 2, 3, 4, 5, 6])
    expect(todaysReading(v, MON)).toMatchObject({ day: 6, doneToday: true })
    const twice = readChapter(r.state, 'PSA', 23, MON)
    expect(twice.finished).toBeNull()
    expect(twice.state).toBe(r.state)
  })

  it('does not finish a plan day with any other chapter', () => {
    const r = readChapter(onDaySix(), 'PSA', 22, MON)
    expect(r.paid).toBe(true)
    expect(r.finished).toBeNull()
    expect(viewOf(r.state).plans['psalms-30'].completed).toEqual([1, 2, 3, 4, 5])
  })

  it('does not finish a second plan day on the same day', () => {
    const r = readChapter(onDaySix(), 'PSA', 23, MON)
    const next = readChapter(r.state, 'PSA', 24, MON) // day 7's chapter, same day
    expect(next.paid).toBe(true)
    expect(next.finished).toBeNull()
    expect(viewOf(next.state).plans['psalms-30'].completed).toHaveLength(6)
    // tomorrow day 7 is today's reading and finishes
    expect(todaysReading(viewOf(next.state), day(1))).toMatchObject({
      day: 7,
      passage: { chapter: 24 },
    })
  })

  it('finishes the plan day when the chapter was read from the Bible first: marks the day, pays nothing more', () => {
    let s = readChapter(emptyReading(), 'PSA', 23, MON).state // no plan yet: a plain read
    s = startPlan(s, 'psalms-30', MON)
    const base = {
      ...viewOf(s),
      plans: { 'psalms-30': { active: true, startedOn: '2026-12-09', completed: [1, 2, 3, 4, 5] } },
    }
    s = { ...s, base, outbox: [] }
    expect(readingDone(viewOf(s), 'PSA', 23, MON)).toBe(false) // can still finish today's plan day
    const r = readChapter(s, 'PSA', 23, MON)
    expect(r.paid).toBe(false)
    expect(r.finished).toMatchObject({ day: 6 })
    expect(pendingSeeds(r.state)).toBe(0)
    expect(todaysReading(viewOf(r.state), MON)).toMatchObject({ day: 6, doneToday: true })
  })

  it('reports a finished plan', () => {
    const base = {
      ...viewOf(startPlan(emptyReading(), 'proverbs-7', MON)),
      plans: {
        'proverbs-7': { active: true, startedOn: '2026-12-01', completed: [1, 2, 3, 4, 5, 6, 7] },
      },
    }
    expect(todaysReading(base, MON)).toMatchObject({ day: null, passage: null, doneToday: false })
  })

  it('switches the active plan and keeps the other one’s progress', () => {
    let s = onDaySix()
    s = startPlan(s, 'luke-24', MON)
    const v = viewOf(s)
    expect(activePlanId(v)).toBe('luke-24')
    expect(v.plans['psalms-30']).toMatchObject({ active: false, completed: [1, 2, 3, 4, 5] })
    expect(startPlan(s, 'luke-24', MON)).toBe(s) // already active
    expect(startPlan(s, 'nope', MON)).toBe(s) // unknown plan
  })
})

describe('the outbox', () => {
  it('moves a confirmed op into the base and pays nothing twice when the pull already has it', () => {
    const r = readChapter(onDaySix(), 'PSA', 23, MON)
    const id = r.state.outbox[0].id
    const settled = settleOp(r.state, id)
    expect(settled.outbox).toEqual([])
    expect(viewOf(settled)).toEqual(viewOf(r.state))
    expect(pendingSeeds(settled)).toBe(0)
    // an offline replay: the server already had it, the pull brings it back, the unsent copy is still queued
    const pulled = mergeServer(r.state, viewOf(settled))
    expect(viewOf(pulled).chapters).toBe(viewOf(settled).chapters) // not counted twice
    expect(pendingSeeds(pulled)).toBe(0)
  })

  it('replays unsent actions over a fresh pull', () => {
    let s = readChapter(emptyReading(), 'JHN', 3, MON).state
    s = setHighlight(s, 'JHN', 3, 16, '#FFE9A8')
    const pulled = mergeServer(s, {
      plans: {},
      log: [],
      chapters: 7,
      highlights: { 'GEN:1:1': '#D6F0C2' },
      notes: {},
    })
    const v = viewOf(pulled)
    expect(v.highlights).toEqual({ 'GEN:1:1': '#D6F0C2', 'JHN:3:16': '#FFE9A8' })
    expect(v.chapters).toBe(8)
  })

  it('drops a refused op', () => {
    const r = readChapter(emptyReading(), 'JHN', 3, MON)
    expect(dropOp(r.state, r.state.outbox[0].id).outbox).toEqual([])
  })
})

describe('highlights and notes', () => {
  it('sets, changes and clears a highlight; a repeat is a no-op', () => {
    let s = setHighlight(emptyReading(), 'PSA', 23, 4, '#FFE9A8')
    expect(viewOf(s).highlights[verseKey('PSA', 23, 4)]).toBe('#FFE9A8')
    expect(setHighlight(s, 'PSA', 23, 4, '#FFE9A8')).toBe(s)
    s = setHighlight(s, 'PSA', 23, 4, '#CDE7FA')
    expect(viewOf(s).highlights[verseKey('PSA', 23, 4)]).toBe('#CDE7FA')
    s = setHighlight(s, 'PSA', 23, 4, null)
    expect(viewOf(s).highlights).toEqual({})
  })

  it('saves a note and deletes it with empty text', () => {
    let s = setNote(emptyReading(), 'PSA', 23, 4, '  Even in the valley.  ')
    expect(viewOf(s).notes[verseKey('PSA', 23, 4)]).toBe('Even in the valley.')
    s = setNote(s, 'PSA', 23, 4, '   ')
    expect(viewOf(s).notes).toEqual({})
  })

  it('applyOp never mutates the base it is given', () => {
    const b = viewOf(emptyReading())
    const before = JSON.stringify(b)
    applyOp(b, { id: 'x', t: 'hl', book: 'PSA', chapter: 1, verse: 1, color: '#FFE9A8' })
    expect(JSON.stringify(b)).toBe(before)
  })
})

describe('recent chapters and the saved copy', () => {
  it('keeps the last three, newest first, without repeats', () => {
    let s = emptyReading()
    for (const [b, c] of [
      ['PSA', 23],
      ['LUK', 2],
      ['JHN', 3],
      ['PSA', 23],
      ['GEN', 1],
    ] as const)
      s = pushRecent(s, b, c)
    expect(s.recent).toEqual(['GEN:1', 'PSA:23', 'JHN:3'])
    expect(pushRecent(s, 'GEN', 1)).toBe(s)
  })

  it('round-trips through JSON and survives garbage', () => {
    const s = setNote(readChapter(onDaySix(), 'PSA', 23, MON).state, 'PSA', 23, 1, 'hi')
    expect(parseReading(JSON.stringify(s))).toEqual({ ...s, known: true }) // it holds something, so it came from somewhere
    for (const raw of [null, '', '{', '[]', '{"base":1}', '{"base":{},"outbox":"x"}'])
      expect(parseReading(raw)).toEqual(emptyReading())
    const odd = parseReading(
      JSON.stringify({
        ...s,
        outbox: [{ nope: 1 }, ...s.outbox],
        recent: [1, 'PSA:1'],
        textSize: 9,
      }),
    )
    expect(odd.outbox).toHaveLength(s.outbox.length)
    expect(odd.recent).toEqual(['PSA:1'])
    expect(odd.textSize).toBe(1)
  })
})
