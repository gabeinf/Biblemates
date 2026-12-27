import { describe, expect, it } from '@jest/globals'
import {
  clearProgress,
  emptySessions,
  finishSession,
  mergeServerSessions,
  parseSessions,
  questBar,
  resumeLabel,
  rollbackSession,
  rolloverSessions,
  saveProgress,
  settleSave,
  settleSession,
} from './session-state'

const now = new Date(2026, 11, 19, 10, 0)
const midnight = new Date(2026, 11, 20, 0, 5)
const fresh = () => emptySessions(now)

describe('finishing a session', () => {
  it('records it once, queues it for the server, and reports the first of the day', () => {
    const a = finishSession(fresh(), 'pray', { who: 'Rachel' }, now)
    expect(a).toMatchObject({ completed: true, first: true })
    expect(a.state.done).toEqual(['pray'])
    expect(a.state.pending).toEqual([{ day: '2026-12-19', id: 'pray', ctx: { who: 'Rachel' } }])
    const b = finishSession(a.state, 'love', {}, now)
    expect(b).toMatchObject({ completed: true, first: false }) // a later session keeps the streak safe
    expect(b.state.pending).toHaveLength(2)
  })

  it('is one-way: a double tap, a reopen or a replay changes nothing', () => {
    const a = finishSession(fresh(), 'q1', {}, now).state
    const again = finishSession(a, 'q1', { other: 'ctx' }, now)
    expect(again.completed).toBe(false)
    expect(again.first).toBe(false)
    expect(again.state).toBe(a)
    expect(again.state.pending).toHaveLength(1)
  })

  it('drops the Resume point of the session that finished', () => {
    let s = saveProgress(fresh(), 'pray', 1, { who: 'Rachel' }, now)
    expect(s.progress.pray).toEqual({ step: 1, ctx: { who: 'Rachel' } })
    s = finishSession(s, 'pray', { who: 'Rachel' }, now).state
    expect(s.progress.pray).toBeUndefined()
    expect(s.saves).toEqual([])
  })

  it('keeps an unsent completion for its own day after midnight', () => {
    const s = finishSession(fresh(), 'q1', {}, now).state
    const next = rolloverSessions(s, midnight)
    expect(next.done).toEqual([])
    expect(next.pending).toEqual([{ day: '2026-12-19', id: 'q1', ctx: {} }])
    expect(finishSession(next, 'q1', {}, midnight).completed).toBe(true) // a new day, a new completion
  })

  it('settles a confirmed completion, and rolls back one the server refuses for good', () => {
    const s = finishSession(fresh(), 'q1', {}, now).state
    expect(settleSession(s, { day: '2026-12-19', id: 'q1' })).toMatchObject({
      pending: [],
      done: ['q1'],
    })
    expect(rollbackSession(s, { day: '2026-12-19', id: 'q1' })).toMatchObject({
      pending: [],
      done: [],
    })
    const late = rolloverSessions(s, midnight)
    expect(rollbackSession(late, { day: '2026-12-19', id: 'q1' }).done).toEqual([]) // yesterday's refusal never touches today
  })
})

describe('Resume', () => {
  it('remembers the step and choices and replaces an older unsent save', () => {
    let s = saveProgress(fresh(), 'q3', 1, { things: ['Family'] }, now)
    s = saveProgress(s, 'q3', 1, { things: ['Family', 'Rest'] }, now)
    expect(s.progress.q3).toEqual({ step: 1, ctx: { things: ['Family', 'Rest'] } })
    expect(s.saves).toEqual([
      { day: '2026-12-19', id: 'q3', step: 1, ctx: { things: ['Family', 'Rest'] } },
    ])
    expect(settleSave(s, s.saves[0]).saves).toEqual([])
    expect(settleSave(s, s.saves[0]).progress.q3).toBeDefined() // sent, but still resumable
  })

  it('is discarded at local midnight', () => {
    const s = saveProgress(fresh(), 'read', 2, {}, now)
    expect(rolloverSessions(s, now).progress.read).toBeDefined()
    expect(rolloverSessions(s, midnight)).toMatchObject({
      day: '2026-12-20',
      progress: {},
      done: [],
    })
  })

  it('is not saved for a session already finished today, and can be cleared', () => {
    const done = finishSession(fresh(), 'love', {}, now).state
    expect(saveProgress(done, 'love', 1, {}, now)).toBe(done)
    const s = saveProgress(fresh(), 'love', 1, {}, now)
    expect(clearProgress(s, 'love').progress).toEqual({})
    expect(clearProgress(fresh(), 'love')).toEqual(fresh())
  })

  it('labels a Today row and a quest card', () => {
    expect(resumeLabel({ step: 1, ctx: {} }, 3)).toBe('Resume · step 2 of 3')
    expect(questBar(false, undefined, 2)).toEqual({ text: '2 steps', fill: 0 })
    expect(questBar(false, { step: 1, ctx: {} }, 3)).toEqual({ text: 'Step 2 of 3', fill: 1 / 3 })
    // the session has fewer steps than when it was left
    expect(resumeLabel({ step: 3, ctx: {} }, 2)).toBe('Resume · step 2 of 2')
    expect(questBar(false, { step: 3, ctx: {} }, 2)).toEqual({ text: 'Step 2 of 2', fill: 1 / 2 })
    expect(questBar(true, undefined, 3)).toEqual({ text: 'Done', fill: 1 })
  })
})

describe('server rows', () => {
  const server = (o: object = {}) => ({ day: '2026-12-19', done: [], progress: [], ...o })

  it('unions sessions another device finished, and drops the Resume point they replace', () => {
    const s = saveProgress(fresh(), 'q1', 1, {}, now)
    const m = mergeServerSessions(s, server({ done: ['q1', 'love', 'nonsense'] }))
    expect(m.done).toEqual(['q1', 'love'])
    expect(m.progress.q1).toBeUndefined()
    expect(mergeServerSessions(m, server({ done: ['q1', 'love'] }))).toBe(m) // nothing new: same object
  })

  it('fills a Resume gap from the server, but never overrides what the device has or has not sent', () => {
    const a = mergeServerSessions(
      fresh(),
      server({ progress: [{ id: 'pray', step: 1, ctx: { who: 'Gideon' } }] }),
    )
    expect(a.progress.pray).toEqual({ step: 1, ctx: { who: 'Gideon' } })
    const local = saveProgress(fresh(), 'pray', 2, { who: 'Rachel' }, now)
    const b = mergeServerSessions(
      local,
      server({ progress: [{ id: 'pray', step: 1, ctx: { who: 'Gideon' } }] }),
    )
    expect(b.progress.pray?.step).toBe(2)
    const sent = settleSave(local, local.saves[0])
    expect(
      mergeServerSessions(sent, server({ progress: [{ id: 'pray', step: 0, ctx: {} }] })).progress
        .pray?.step,
    ).toBe(2)
    const fin = finishSession(fresh(), 'pray', {}, now).state
    expect(
      mergeServerSessions(fin, server({ progress: [{ id: 'pray', step: 1, ctx: {} }] })).progress
        .pray,
    ).toBeUndefined()
  })

  it('ignores rows for another day', () => {
    const s = fresh()
    expect(mergeServerSessions(s, server({ day: '2026-12-18', done: ['q1'] }))).toBe(s)
  })
})

describe('saved copy', () => {
  it('round-trips', () => {
    let s = finishSession(fresh(), 'q1', { x: 'y' }, now).state
    s = saveProgress(s, 'pray', 1, { who: 'Rachel' }, now)
    expect(parseSessions(JSON.stringify(s), now)).toEqual(s)
  })

  it('falls back to a fresh day on anything unexpected, and cleans junk entries', () => {
    expect(parseSessions(null, now)).toEqual(fresh())
    expect(parseSessions('not json', now)).toEqual(fresh())
    expect(parseSessions('[1,2]', now)).toEqual(fresh())
    const junk = {
      day: '2026-12-19',
      done: ['q1', 'bogus', 7],
      progress: {
        pray: { step: 1, ctx: { who: 'R', n: 5, list: ['a', 2] } },
        bogus: { step: 1 },
        love: { step: 'x' },
      },
      pending: [{ day: '2026-12-19', id: 'q1' }, { id: 'q2' }, null],
      saves: [
        { day: '2026-12-19', id: 'pray', step: 1, ctx: {} },
        { day: 1, id: 'pray', step: 1 },
      ],
    }
    const p = parseSessions(JSON.stringify(junk), now)
    expect(p.done).toEqual(['q1'])
    expect(p.progress).toEqual({ pray: { step: 1, ctx: { who: 'R' } } })
    expect(p.pending).toEqual([{ day: '2026-12-19', id: 'q1', ctx: {} }])
    expect(p.saves).toHaveLength(1)
  })

  it('applies the midnight reset when loading yesterday’s save', () => {
    const s = saveProgress(finishSession(fresh(), 'q1', {}, now).state, 'pray', 1, {}, now)
    const loaded = parseSessions(JSON.stringify(s), midnight)
    expect(loaded).toMatchObject({ day: '2026-12-20', done: [], progress: {} })
    expect(loaded.pending).toHaveLength(1)
  })

  it('bounds what a saved choice can hold', () => {
    const big = {
      day: '2026-12-19',
      progress: { pray: { step: 0, ctx: { a: 'x'.repeat(500), l: Array(20).fill('y') } } },
    }
    const p = parseSessions(JSON.stringify(big), now).progress.pray!.ctx
    expect((p.a as string).length).toBe(200)
    expect(p.l).toHaveLength(8)
  })
})
