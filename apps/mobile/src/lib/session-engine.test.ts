import { describe, expect, it } from '@jest/globals'
import {
  HOLD_MS,
  fillTap,
  holdProgress,
  holdRelease,
  multiToggle,
  needsLeaveSheet,
  pickChoice,
  pickResult,
  runReducer,
  sproutCaption,
  sproutStrip,
  startRun,
  stepSay,
  streakTile,
  whatsLeft,
} from './session-engine'

describe('run', () => {
  it('starts at step 1 untouched, or resumes with the saved step and choices', () => {
    expect(startRun(null, 3)).toMatchObject({
      i: 0,
      ctx: {},
      touched: false,
      finished: false,
      resumedAt: null,
    })
    const r = startRun({ step: 1, ctx: { who: 'Rachel' } }, 3)
    expect(r).toMatchObject({ i: 1, ctx: { who: 'Rachel' }, touched: false, resumedAt: 1 })
    expect(startRun({ step: 9, ctx: {} }, 3).i).toBe(2) // a script that got shorter
    expect(startRun({ step: -2, ctx: {} }, 3).i).toBe(0)
    expect(startRun({ step: 0, ctx: { a: 'b' } }, 3).resumedAt).toBeNull()
  })

  it('moves through the steps, remembers choices, and finishes on the last next', () => {
    let r = startRun(null, 2)
    r = runReducer(r, { type: 'choose', key: 'who', value: 'Rachel', extra: { whoId: 'u2' } })
    expect(r).toMatchObject({ touched: true, ctx: { who: 'Rachel', whoId: 'u2' } })
    r = runReducer(r, { type: 'next', total: 2 })
    expect(r).toMatchObject({ i: 1, finished: false })
    r = runReducer(r, { type: 'next', total: 2 })
    expect(r.finished).toBe(true)
    expect(runReducer(r, { type: 'next', total: 2 })).toBe(r) // a double tap on the last step changes nothing
  })

  it('asks before leaving only when there is something to lose', () => {
    const fresh = startRun(null, 3)
    expect(needsLeaveSheet(fresh)).toBe(false) // step 1, untouched: just close
    expect(needsLeaveSheet(runReducer(fresh, { type: 'touch' }))).toBe(true)
    expect(needsLeaveSheet(startRun({ step: 1, ctx: {} }, 3))).toBe(true)
    expect(runReducer(runReducer(fresh, { type: 'touch' }), { type: 'touch' }).touched).toBe(true)
  })

  it('says "Welcome back" on the resumed step until the user does something', () => {
    const r = startRun({ step: 1, ctx: {} }, 3)
    expect(stepSay(r, 'Simple is good.', 3)).toBe('Welcome back! Step 2 of 3.')
    expect(stepSay(runReducer(r, { type: 'touch' }), 'Simple is good.', 3)).toBe('Simple is good.')
    expect(stepSay(startRun(null, 3), 'Hello', 3)).toBe('Hello')
  })
})

describe('pick and quiz', () => {
  const quiz = { ok: 1, yes: 'Yes!', no: 'Not quite.' }
  it('marks a right and a wrong answer, never blocking', () => {
    expect(pickResult(quiz, 1)).toEqual({ good: true, line: 'Yes!', mood: 'excited' })
    expect(pickResult(quiz, 0)).toEqual({ good: false, line: 'Not quite.', mood: 'thinking' })
    expect(pickResult({}, 0)).toBeNull() // a plain pick has no result
  })
  it('remembers the label, and the id when an option carries one', () => {
    expect(pickChoice('who', 'Peace')).toEqual({ value: 'Peace' })
    expect(pickChoice('who', { label: 'Rachel', sub: 'Exam', id: 'u2' })).toEqual({
      value: 'Rachel',
      extra: { whoId: 'u2' },
    })
    expect(pickChoice('who', { label: 'Someone I care about' })).toEqual({
      value: 'Someone I care about',
    })
  })
})

describe('multi', () => {
  it('picks exactly N: refuses a fourth, lets you swap', () => {
    let sel: number[] = []
    for (const k of [4, 1, 6]) sel = multiToggle(sel, k, 3).sel
    expect(sel).toEqual([1, 4, 6])
    expect(multiToggle(sel, 2, 3)).toEqual({ sel: [1, 4, 6], full: true })
    sel = multiToggle(sel, 4, 3).sel
    expect(sel).toEqual([1, 6])
    expect(multiToggle(sel, 2, 3)).toEqual({ sel: [1, 2, 6], full: false })
  })
})

describe('fill', () => {
  const ans = ['shepherd', 'shall', 'want']
  it('fills blanks in order; a wrong word leaves the blank empty', () => {
    const empty = [null, null, null]
    expect(fillTap(empty, 'king', ans)).toEqual({ vals: empty, ok: false, done: false })
    expect(fillTap(empty, 'shall', ans)!.ok).toBe(false) // right word, wrong blank
    const a = fillTap(empty, 'shepherd', ans)!
    expect(a).toEqual({ vals: ['shepherd', null, null], ok: true, done: false })
    const b = fillTap(fillTap(a.vals, 'shall', ans)!.vals, 'want', ans)!
    expect(b).toEqual({ vals: ans, ok: true, done: true })
    expect(fillTap(b.vals, 'want', ans)).toBeNull() // nothing left to fill
  })
})

describe('hold to pray', () => {
  it('fills the ring in 2.4 seconds and clamps', () => {
    expect(HOLD_MS).toBe(2400)
    expect(holdProgress(0)).toBe(0)
    expect(holdProgress(1200)).toBe(0.5)
    expect(holdProgress(1200, 0.25)).toBe(0.75)
    expect(holdProgress(5000)).toBe(1)
    expect(holdProgress(-5)).toBe(0)
  })
  it('resets and tells you to keep holding when released early, but never once complete or not started', () => {
    expect(holdRelease(0.4)).toEqual({ reset: true, say: 'Keep holding. I am right here.' })
    expect(holdRelease(0)).toEqual({ reset: false, say: null })
    expect(holdRelease(1)).toEqual({ reset: false, say: null })
  })
})

describe('done screen', () => {
  it('grows one sprout per session finished today, the newest marked, seven plots at most', () => {
    expect(sproutStrip(0).filter((s) => s.grown)).toHaveLength(0)
    const s = sproutStrip(3)
    expect(s.map((x) => x.grown)).toEqual([true, true, true, false, false, false, false])
    expect(s.filter((x) => x.isNew).map((x) => x.k)).toEqual([2])
    expect(sproutStrip(12).filter((x) => x.grown)).toHaveLength(7)
    expect(sproutStrip(1)[0].h).toBe(14)
    expect(sproutStrip(2)[1].h).toBe(14 + 7)
    expect(sproutCaption(1)).toBe('1 sprout today')
    expect(sproutCaption(4)).toBe('4 sprouts today')
  })

  it('says what is left: goals on Today, crates on Quests', () => {
    const o = { questsTotal: 5, goalsDone: 1, goalsTotal: 3, questsDone: 0 }
    expect(whatsLeft('today', o)).toBe('2 goals left on today’s path.')
    expect(whatsLeft('today', { ...o, goalsDone: 2 })).toBe('1 goal left on today’s path.')
    expect(whatsLeft('today', { ...o, goalsDone: 3 })).toBe(
      'The evening star is waiting on your path.',
    )
    expect(whatsLeft('quests', { ...o, questsDone: 1 })).toBe('1 more quest to open a crate.')
    expect(whatsLeft('quests', { ...o, questsDone: 0 })).toBe('2 more quests to open a crate.')
    expect(whatsLeft('quests', { ...o, questsDone: 2 })).toBe('A harvest crate is ready to open.')
    expect(whatsLeft('quests', { ...o, questsDone: 5 })).toBe('Every crate is yours today!')
    expect(whatsLeft('quests', { ...o, questsDone: 4, questsTotal: 4 })).toBe(
      'Every crate is yours today!',
    )
  })

  it('moves the streak on the first session of the day, keeps it safe after', () => {
    expect(streakTile(true)).toBe('Streak +1')
    expect(streakTile(false)).toBe('Streak safe')
  })
})
