import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { bindMoments, getSeen, noteSeen, noteShown } from './moments'
import {
  firstDue,
  dayLine,
  firstLines,
  lastWeek,
  mendedLine,
  missedLine,
  nextMoment,
  seenBy,
  streakWords,
  VERSE,
  withMe,
  type SharedStreak,
} from './shared-streak'

const mockDisk = new Map<string, string>()
jest.mock('./quest-store', () => ({
  readSaved: (k: string) => mockDisk.get(k) ?? null,
  writeSaved: (k: string, v: string) => void mockDisk.set(k, v),
}))

const D = '2026-12-25'
const people = (...ins: boolean[]) =>
  ins.map((on, i) => ({ id: `u${i}`, name: i ? `P${i} Q` : 'Me', in: on, counts: true, rest: false }))
const streak = (over: Partial<SharedStreak> = {}): SharedStreak => ({
  circle: true,
  day: D,
  n: 12,
  best: 12,
  in: 2,
  of: 4,
  people: people(false, true, true, false),
  full: false,
  days: {},
  last: '2026-12-24',
  repair: null,
  fixed: null,
  lost: null,
  repairs: 0,
  coins: 0,
  seen: {},
  ...over,
})
const repair = { day: '2026-12-24', newest: '2026-12-24', count: 1, you: false }

describe('my first study of the day', () => {
  it('others still to come: the number stays', () => {
    const s = withMe(streak(), D)
    expect(s).toMatchObject({ n: 12, in: 3, full: false })
    expect(firstLines(s)).toEqual([
      'You’re in. 3 of 4 so far.',
      'Day 13 starts when everyone is in.',
    ])
  })

  it('the last one in completes the day', () => {
    const s = withMe(streak({ in: 3, people: people(false, true, true, true) }), D)
    expect(firstLines(s)).toEqual(['Day 13, together.'])
    expect(seenBy({ k: 'first', s })).toEqual({ first: D, roll: D })
  })

  it.each([
    ['back after resting', true],
    ['on the day I joined', false],
  ])('%s I was not waited for, and count once I study', (_n, rest) => {
    const all = people(false, true, true, false)
    all[0] = { ...all[0], counts: false, rest }
    const s = withMe(streak({ in: 2, of: 3, people: all }), D)
    expect(s).toMatchObject({ n: 12, in: 3, of: 4, full: false })
    expect(s.people[0]).toMatchObject({ in: true, counts: true, rest: false })
    expect(firstLines(s)[0]).toBe('You’re in. 3 of 4 so far.')
  })

  it('back after resting, with no circle, it is my day at once', () => {
    const me = { ...people(false)[0], counts: false, rest: true }
    const s = withMe(streak({ circle: false, in: 0, of: 0, people: [me] }), D)
    expect(s).toMatchObject({ in: 1, of: 1, full: true, n: 13 })
  })

  it('alone it counts at once', () => {
    const s = withMe(streak({ circle: false, in: 0, of: 1, people: people(false) }), D)
    expect(firstLines(s)).toEqual(['Day 13.'])
  })

  it('a day the server has counted is not counted again', () => {
    const s = streak({ n: 13, in: 4, full: true, people: people(true, true, true, true) })
    expect(withMe(s, D)).toBe(s)
  })

  it('from yesterday’s copy only my flame is known', () => {
    const s = withMe(
      streak({ day: '2026-12-24', in: 4, full: true, people: people(true, true) }),
      D,
    )
    expect(s).toMatchObject({ day: D, in: 1, full: false, n: 12 })
    expect(s.people.map((p) => p.in)).toEqual([true, false])
  })

  it('a day in the repair window does not count yet', () => {
    const s = withMe(streak({ in: 3, repair, people: people(false, true, true, true) }), D)
    expect(s.n).toBe(12)
    expect(firstLines(s)).toEqual([
      'You’re in. 4 of 4 so far.',
      'Your 12 day streak needs a repair.',
    ])
  })

  it('is due once a day, and settling later brings no second screen', () => {
    expect(firstDue({}, D)).toBe(true)
    expect(firstDue({ first: D }, D)).toBe(false)
    expect(seenBy({ k: 'first', s: withMe(streak(), D), guess: true })).toEqual({
      first: D,
      roll: D,
    })
    expect(seenBy({ k: 'first', s: withMe(streak(), D) })).toEqual({ first: D })
  })
})

describe('what waits on opening the app', () => {
  it('a day completed while I was away, once, with the newest number', () => {
    expect(nextMoment(streak(), { roll: '2026-12-21' })).toMatchObject({ k: 'roll' })
    expect(nextMoment(streak(), { roll: '2026-12-24' })).toBeNull()
  })

  it('the roll-up first, then the repair, once per missed day', () => {
    const s = streak({ repair, last: '2026-12-23' })
    expect(nextMoment(s, {})?.k).toBe('roll')
    expect(nextMoment(s, { roll: '2026-12-23' })?.k).toBe('repair')
    expect(nextMoment(s, { roll: '2026-12-23', repair: '2026-12-24' })).toBeNull()
    const two = streak({ last: null, repair: { ...repair, newest: D, count: 2 } })
    expect(nextMoment(two, { repair: '2026-12-24' })?.k).toBe('repair')
  })

  it('a repair by someone else instead of the repair, also after "Not now"', () => {
    const s = streak({ last: D, fixed: { day: '2026-12-24', me: false, name: 'Rachel M' } })
    const m = nextMoment(s, { roll: '2026-12-23', repair: '2026-12-24' })!
    expect(m.k).toBe('mended')
    expect(nextMoment(s, { repair: '2026-12-24', ...seenBy(m) })).toBeNull() // no roll-up on top
    expect(nextMoment({ ...s, last: null, fixed: { ...s.fixed!, me: true } }, {})).toBeNull()
  })

  it('a streak that was lost, once, also for whoever saw the repair and passed', () => {
    const s = streak({ n: 0, last: null, lost: '2026-12-22' })
    expect(nextMoment(s, {})?.k).toBe('lost')
    expect(nextMoment(s, { repair: '2026-12-22' })?.k).toBe('lost')
    expect(nextMoment(s, seenBy({ k: 'lost', s }))).toBeNull()
  })
})

describe('words', () => {
  it('never says who missed the day', () => {
    expect(missedLine(streak({ repair }), D)).toBe('Someone in your circle missed yesterday.')
    expect(missedLine(streak({ repair: { ...repair, you: true } }), D)).toBe(
      'You missed yesterday.',
    )
    expect(missedLine(streak({ repair: { ...repair, day: '2026-12-23' } }), D)).toBe(
      'Someone in your circle missed Wednesday.',
    )
    expect(missedLine(streak({ repair: { ...repair, count: 2 } }), D)).toMatch(/2 days were missed/)
  })

  /** One letter per person, me first: i in, o not yet, r resting, n joined today. */
  const circleOf = (code: string) => {
    const all = [...code].map((c, i) => ({
      id: `u${i}`,
      name: ['Ruth', 'Rachel', 'Gideon', 'Naomi', 'Ezra', 'Lydia'][i],
      in: c === 'i',
      counts: c === 'i' || c === 'o',
      rest: c === 'r',
    }))
    const of = all.filter((p) => p.counts).length
    const isIn = all.filter((p) => p.in).length
    return streak({ circle: code.length > 1, people: all, of, in: isIn, full: isIn === of })
  }
  const missed = [
    ['me', { ...repair, you: true }],
    ['a friend', repair],
    ['several, on two days', { ...repair, count: 2 }],
    ['everyone', { ...repair, you: true, count: 2 }],
  ] as const
  it.each(
    [1, 2, 3, 4, 5, 6].flatMap((n) => [
      ['some are in', 'i' + 'o'.repeat(n - 1)],
      ['everyone is in', 'i'.repeat(n)],
      ['the others rest', 'i' + 'r'.repeat(n - 1)],
      ['the others came today', 'i' + 'n'.repeat(n - 1)],
    ]),
  )('fit the people: %s (%s)', (_what, code) => {
    const s = circleOf(code)
    const alone = !/[io]/.test(code.slice(1))
    const said = [
      dayLine(s),
      ...firstLines(s),
      mendedLine(s),
      streakWords({ ...s, day: D }, true, 0).sub,
      ...missed.flatMap(([, r]) => [missedLine({ ...s, repair: r }, D), ...firstLines({ ...s, repair: r })]),
    ].join(' ')
    expect(said).not.toMatch(/0 of|undefined|NaN|\b1 days|Rachel|Gideon|Naomi|Ezra|Lydia/)
    if (alone) expect(said).not.toMatch(/everyone|together|your circle|\d of \d/i)
    else expect(dayLine(s)).toBe('Day 12, together.')
    // whoever missed it, only I am ever told that it was me
    expect(missedLine({ ...s, repair }, D)).not.toMatch(code.length > 1 ? /^You/ : /someone/i)
  })

  it('mends', () => {
    expect(mendedLine(streak())).toBe('Streak repaired. Still 12 days, together.')
    expect(mendedLine(streak({ circle: false }))).toBe('Streak repaired. Still 12 days.')
    const kjv = require('../data/kjv/LAM.json')[2][22]
    expect(VERSE.text).toBe(kjv)
  })

  it('the tile of a finished session: the circle’s day, or my own when alone', () => {
    const today = streak({ day: require('./study-day').todayIso() })
    expect(streakWords(today, true, 0)).toEqual({ title: 'You’re in', sub: '3 of 4 so far' })
    const alone = { ...today, circle: false, in: 0, of: 1, people: people(false) }
    expect(streakWords(alone, true, 0)).toEqual({ title: 'Streak +1', sub: '13 days' })
    expect(streakWords(null, true, 4)).toEqual({ title: 'Streak +1', sub: '5 days' })
    expect(streakWords(undefined, true, 4).sub).not.toMatch(/\d/)
  })

  it('the last seven days end today', () => {
    const w = lastWeek(
      streak({ full: true, days: { '2026-12-24': 'repaired', '2026-12-19': 'missed' } }),
    )
    expect(w.map((d) => d.state)).toEqual([
      'missed',
      undefined,
      undefined,
      undefined,
      undefined,
      'repaired',
      'complete',
    ])
    expect(w[6].iso).toBe(D)
  })
})

describe('what was seen', () => {
  beforeEach(() => {
    mockDisk.clear()
    bindMoments(null)
    bindMoments('u1')
  })

  it('is kept on the device, per player, and never goes back', () => {
    noteShown({ k: 'roll', s: streak() })
    noteSeen('u1', { roll: '2026-12-20', repair: '2026-12-22' })
    expect(getSeen()).toMatchObject({ roll: '2026-12-24', repair: '2026-12-22' })
    bindMoments('u2')
    expect(getSeen()).toEqual({})
    noteSeen('u1', { roll: '2026-12-30' }) // an answer for the player who left
    expect(getSeen()).toEqual({})
    bindMoments('u1')
    expect(getSeen()).toMatchObject({ roll: '2026-12-24', repair: '2026-12-22' })
  })

  it('survives a broken copy', () => {
    mockDisk.set('moments:v1:u3', '{"roll"')
    bindMoments('u3')
    expect(getSeen()).toEqual({})
  })
})
