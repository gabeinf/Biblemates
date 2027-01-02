import { describe, expect, it } from '@jest/globals'
import bundled from '../data/sessions/scripts.json'
import {
  SESSION_FOR_GOAL,
  SESSION_FOR_QUEST,
  SESSION_IDS,
  fill,
  fillText,
  getScript,
  parseRef,
  passageCards,
  passageLabel,
  passageLines,
  refCard,
  refExists,
  refLabel,
  setScriptSource,
  bundledSource,
  stepCount,
  validateScript,
  validateScripts,
  type StepType,
} from './session-scripts'

const sql = () =>
  require('fs').readFileSync(
    '../../supabase/migrations/20261220120000_guided_sessions.sql',
    'utf8',
  ) as string
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

describe('bundled scripts (the build-time check)', () => {
  it('are all valid against the step-type schema', () => {
    expect(validateScripts(bundled)).toEqual([])
  })

  it('cover the seven spec sessions plus the Circle quest, and every step type', () => {
    expect([...SESSION_IDS].sort()).toEqual(['love', 'pray', 'q0', 'q1', 'q2', 'q3', 'qc', 'read'])
    const types = new Set<StepType>()
    for (const id of SESSION_IDS) for (const s of getScript(id).steps) types.add(s.type)
    expect([...types].sort()).toEqual(['cards', 'confirm', 'fill', 'hold', 'pick', 'write'])
    expect(getScript('read').steps.map((s) => s.type)).toEqual(['cards', 'pick', 'hold'])
    expect(getScript('q2').steps.map((s) => s.type)).toEqual(['cards', 'fill', 'confirm'])
    expect(getScript('q3').steps.map((s) => s.type)).toEqual(['write', 'hold'])
  })

  it('reach every Today goal and every daily quest', () => {
    expect(Object.keys(SESSION_FOR_GOAL)).toEqual(['read', 'pray', 'love'])
    for (const [q, id] of Object.entries(SESSION_FOR_QUEST)) {
      expect(getScript(id).quest).toBe(q)
      expect(getScript(id).from).toBe('quests')
    }
    for (const [goal, id] of Object.entries(SESSION_FOR_GOAL)) expect(getScript(id).goal).toBe(goal)
  })

  it('counts steps per session (the "n of N" on rows and cards)', () => {
    expect(stepCount('read')).toBe(3)
    expect(stepCount('q0')).toBe(2)
    expect(stepCount('qc')).toBe(2)
  })

  it('keeps scripture out of the scripts: cards, fill and confirm point at the KJV by ref', () => {
    const q0 = getScript('q0').steps[0]
    expect(q0.type === 'cards' && q0.cards).toEqual(['LUK.2.8', 'LUK.2.9-10', 'LUK.2.11'])
    expect(refCard('LUK.2.11').verses[0].text).toContain('unto you is born this day')
    expect(JSON.stringify(bundled)).not.toContain('shepherd; I shall not want') // no copied verse text
  })

  it('agree with the SQL on the session ids', () => {
    const s = sql()
    for (const id of SESSION_IDS) expect(s).toContain(`'${id}'`)
  })
})

describe('validateScript', () => {
  const good = () => clone(bundled.q1)

  it('accepts a good script and names every problem in a bad one', () => {
    expect(validateScript('q1', good())).toEqual([])
    expect(validateScript('x', null)).toEqual(['x: not an object'])
    const s: any = good()
    s.from = 'nowhere'
    s.color = 'red'
    s.done = ['only one']
    s.goal = 'read' // and a quest too
    const errs = validateScript('q1', s)
    expect(errs.join('\n')).toMatch(/from must be/)
    expect(errs.join('\n')).toMatch(/color must be/)
    expect(errs.join('\n')).toMatch(/done must be/)
    expect(errs.join('\n')).toMatch(/exactly one of goal or quest/)
  })

  it.each([
    ['an unknown step type', (s: any) => (s.steps[0].type = 'swipe'), /unknown step type/],
    ['an unknown mood', (s: any) => (s.steps[0].mood = 'dancing'), /unknown mood/],
    ['a quiz answer outside the options', (s: any) => (s.steps[0].ok = 7), /ok is outside/],
    ['a quiz with no feedback lines', (s: any) => delete s.steps[0].yes, /yes and no lines/],
    [
      'a plain pick with no key',
      (s: any) => (s.steps[0] = { ...s.steps[0], ok: undefined, key: undefined }),
      /needs a key/,
    ],
    ['one option', (s: any) => (s.steps[0].opts = ['only']), /2\+ options/],
    [
      'a ref that is not in the KJV',
      (s: any) => (s.steps[1].cards = ['LUK.15.99']),
      /refs that exist/,
    ],
    ['no steps', (s: any) => (s.steps = []), /1 to 8 steps/],
    ['a missing title', (s: any) => delete s.steps[0].title, /title is required/],
  ])('rejects %s', (_, mutate, expected) => {
    const s = good()
    mutate(s)
    expect(validateScript('q1', s).join('\n')).toMatch(expected)
  })

  it('checks multi, fill, hold and confirm steps', () => {
    const q3: any = clone(bundled.q3)
    const title = { title: 'T', say: 'S', mood: 'happy' }
    q3.steps[0] = { ...title, type: 'multi', key: 'k', n: 99, opts: ['a', 'b', 'c'] }
    expect(validateScript('q3', q3).join('\n')).toMatch(/1 <= n <= options/)
    q3.steps[0].n = 3
    q3.steps[1].label = ''
    expect(validateScript('q3', q3).join('\n')).toMatch(/hold needs a label/)
    const q2: any = clone(bundled.q2)
    q2.steps[1].blanks = ['shepherd', 'missing']
    expect(validateScript('q2', q2).join('\n')).toMatch(/blank must appear/)
    q2.steps[1].blanks = ['shepherd', 'shall', 'want']
    q2.steps[1].bank = ['shepherd']
    expect(validateScript('q2', q2).join('\n')).toMatch(/word bank/)
    q2.steps[2] = { ...q2.steps[2], ref: undefined, body: undefined }
    expect(validateScript('q2', q2).join('\n')).toMatch(/confirm needs/)
  })

  it('checks a write step and a pick that asks why', () => {
    const q3: any = clone(bundled.q3)
    Object.assign(q3.steps[0], { key: '', starters: ['a', 'b', 'c', 'd'], fields: 4, kind: 'x' })
    const errs = validateScript('q3', q3).join('\n')
    for (const m of [/needs a key/, /up to 3 texts/, /fields must be 1 to 3/, /unknown kind/])
      expect(errs).toMatch(m)
    const q1: any = clone(bundled.q1)
    q1.steps[0].sayWhy = true // it is a quiz
    expect(validateScript('q1', q1).join('\n')).toMatch(/sayWhy/)
  })

  it('flags a missing or unknown session id in the whole file', () => {
    const all: any = clone(bundled)
    delete all.q0
    all.zzz = good()
    expect(validateScripts(all)).toEqual(
      expect.arrayContaining(['q0: missing', 'zzz: unknown session id']),
    )
  })
})

describe('refs and text', () => {
  it('parses refs and labels them', () => {
    expect(parseRef('PSA.23.1-2')).toEqual({ book: 'PSA', chapter: 23, from: 1, to: 2 })
    expect(parseRef('1JN.3.16')).toEqual({ book: '1JN', chapter: 3, from: 16, to: 16 })
    expect(parseRef('PSA.23.4-2')).toBeNull()
    expect(parseRef('Psalm 23')).toBeNull()
    expect(refLabel(parseRef('PSA.23.1-2')!)).toBe('Psalm 23:1-2')
    expect(refLabel(parseRef('LUK.2.11')!)).toBe('Luke 2:11')
    expect(refExists('PSA.23.1-6')).toBe(true)
    expect(refExists('PSA.23.1-7')).toBe(false)
    expect(refExists(42)).toBe(false)
  })

  it('fills {key|fallback} templates from what was chosen', () => {
    expect(fill('Hold and pray for {who|your friend}', {})).toBe('Hold and pray for your friend')
    expect(fill('Hold and pray for {who|your friend}', { who: 'Rachel' })).toBe(
      'Hold and pray for Rachel',
    )
    expect(fill('{things|three things}', { things: ['Family', 'Rest'] })).toBe('Family, Rest')
    expect(fill('{a}{b|x}', { a: '1' })).toBe('1x')
    expect(fill('Ask for {ask:lower|peace}.', { ask: 'Wisdom' })).toBe('Ask for wisdom.')
    expect(fill('Ask for {ask:lower|peace}.', {})).toBe('Ask for peace.')
  })

  it('builds the fill-in sentence from the verse itself', () => {
    expect(fillText('PSA.23.1', ['shepherd', 'shall', 'want'])).toBe(
      'The LORD is my {}; I {} not {}.',
    )
  })

  it('splits Psalm 23 into three cards of two verses, and long chapters into four', () => {
    const psalm = passageCards({ book: 'PSA', chapter: 23 })
    expect(psalm.map((c) => c.label)).toEqual(['Psalm 23:1-2', 'Psalm 23:3-4', 'Psalm 23:5-6'])
    const john = passageCards({ book: 'JHN', chapter: 3 })
    expect(john[0].verses).toHaveLength(4)
    expect(john.at(-1)!.label).toBe('John 3:33-36')
    expect(passageCards({ book: 'PSA', chapter: 999 })).toEqual([])
    expect(passageLabel({ book: 'PSA', chapter: 23 })).toBe('Psalm 23')
  })

  it('offers the written lines for Psalm 23 and spread-out first clauses elsewhere', () => {
    expect(passageLines({ book: 'PSA', chapter: 23 })).toHaveLength(5)
    const lines = passageLines({ book: 'JHN', chapter: 3 })
    expect(lines).toHaveLength(5)
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(60)
    expect(new Set(lines).size).toBe(5)
  })
})

describe('script source', () => {
  it('can be swapped for another (a remote table later) and reports a missing script', () => {
    const swapped = { ...getScript('love'), done: ['Remote', 'Copy'] as [string, string] }
    setScriptSource({ get: (id) => (id === 'love' ? swapped : undefined) })
    expect(getScript('love').done[0]).toBe('Remote')
    expect(() => getScript('read')).toThrow('no script for session read')
    setScriptSource(bundledSource)
    expect(getScript('love').done[0]).toBe('Love shown')
  })
})
