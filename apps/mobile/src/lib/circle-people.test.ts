import { describe, expect, it } from '@jest/globals'
import {
  eveningBody,
  inLine as pushLine,
  morningBody,
} from '../../../../supabase/functions/_shared/words'
import {
  BODY,
  circleNow,
  dayChip,
  days,
  fireWords,
  HEAD,
  inLine,
  linesOf,
  PER_LINE,
  type Person,
  rowPitch,
  seatWords,
  SHEEP_SLOTS,
} from './circle-people'

const NAMES = ['Ana Ruiz', 'Ben', 'Chloe Park', 'Dan', 'Eve', 'Finn', 'Gus', 'Hope']
type Kind = 'in' | 'open' | 'rest' | 'new'
/** One letter per person, me first: i in, o not yet, r resting, n joined today. */
const KIND: Record<string, Kind> = { i: 'in', o: 'open', r: 'rest', n: 'new' }
const people = (code: string): Person[] =>
  [...code].map((c, i) => ({
    id: `p${i}`,
    name: NAMES[i],
    in: KIND[c] === 'in',
    counts: KIND[c] === 'in' || KIND[c] === 'open',
    rest: KIND[c] === 'rest',
  }))
const now = (code: string) => circleNow(people(code), 'p0')

// ---------------------------------------------------------------- the matrix: every size, every state
const STATES: Record<string, (n: number) => string> = {
  'nobody in': (n) => 'o'.repeat(n),
  'only you': (n) => 'i' + 'o'.repeat(n - 1),
  'only the others': (n) => 'o' + 'i'.repeat(n - 1),
  'all but one': (n) => 'i'.repeat(n - 1) + 'o',
  everyone: (n) => 'i'.repeat(n),
  'one resting': (n) => 'i' + 'o'.repeat(Math.max(0, n - 2)) + 'r',
  'everyone but you resting': (n) => 'o' + 'r'.repeat(n - 1),
  'everyone but you resting, you are in': (n) => 'i' + 'r'.repeat(n - 1),
  'you waking up': (n) => 'r' + 'o'.repeat(n - 1),
  'one joined today': (n) => 'o'.repeat(n - 1) + 'n',
  'you joined today': (n) => 'n' + 'i'.repeat(n - 1),
}
const cells = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) =>
  Object.entries(STATES).map(([state, code]) => ({ n, state, code: code(n).slice(0, n) })),
)

describe('the circle, at every size and in every state', () => {
  it.each(cells)('$n: $state', ({ n, code }) => {
    const c = now(code)
    expect(c.seats).toHaveLength(n)
    expect(c.seats[0]).toMatchObject({ you: true, label: 'You' })
    expect(c.seats.filter((s) => s.you)).toHaveLength(1)
    expect(new Set(c.seats.map((s) => s.label)).size).toBe(n)

    // the count is the flames: never a resting friend, never more in than counted
    const flames = [...code].filter((k) => k === 'i').length
    expect(c.in).toBe(flames)
    expect(c.of).toBe([...code].filter((k) => k === 'i' || k === 'o').length)
    expect(c.all).toBe(flames > 0 && flames === c.of)
    expect(c.solo).toBe(n === 1)
    expect(c.alone).toBe(!/[io]/.test(code.slice(1)))

    const { title, subtitle, invite } = fireWords(c)
    const said = [title, subtitle].join(' ')
    expect(said).not.toMatch(/0 of|missed|undefined|NaN/)
    expect(invite).toBe(n === 1)
    if (c.alone) expect(said).not.toMatch(/everyone|together|your circle|shepherds|\d of \d/i)
    else expect(subtitle).toBe(c.all ? 'Everyone is here. Bonfire!' : inLine(c))

    for (const s of c.seats) {
      const words = seatWords(s, false, true)
      expect(words).not.toMatch(/missed/)
      // no nudge for yourself, nor for someone who is in
      expect(/nudge/.test(words)).toBe(!s.you && s.state !== 'in')
    }
  })

  it.each([
    ['i', 'Your fire is lit.', ''],
    ['o', 'Tonight’s fire', 'One study lights it'],
    ['oo', 'Tonight’s fire', 'Nobody is in yet'],
    ['io', 'Tonight’s fire', '1 of 2 is in'],
    ['iioi', 'Tonight’s fire', '3 of 4 are in'],
    ['ii', 'Bonfire night', 'Everyone is here. Bonfire!'],
    ['iir', 'Bonfire night', 'Everyone is here. Bonfire!'],
    ['ir', 'Your fire is lit.', 'Ben is resting'],
    ['irr', 'Your fire is lit.', '2 friends are resting'],
    ['in', 'Your fire is lit.', 'Ben counts from tomorrow'],
  ])('the fire card says it for %s', (code, title, subtitle) => {
    expect(fireWords(now(code))).toMatchObject({ title, subtitle })
  })

  it('a server without the shared streak: the day waits for everyone', () => {
    const c = circleNow(
      [
        { id: 'p0', name: 'Ana', in: true },
        { id: 'p1', name: 'Ben', in: false },
      ],
      'p0',
    )
    expect([c.in, c.of, c.alone]).toEqual([1, 2, false])
  })

  it('nobody known yet is nobody, not a crash', () => {
    expect(circleNow([], 'p0')).toMatchObject({
      seats: [],
      in: 0,
      of: 0,
      solo: true,
      alone: true,
      all: false,
    })
  })

  it('names: two who share one, long, emoji, and none', () => {
    const named = (...names: (string | null)[]) =>
      circleNow(
        names.map((name, i) => ({ id: `p${i}`, name, in: false })),
        'p0',
      ).seats.map((s) => s.label)
    expect(named('Me', 'Sam Lee', 'Sam Ortiz', 'Ruth Lee')).toEqual([
      'You',
      'Sam L.',
      'Sam O.',
      'Ruth',
    ])
    expect(named('Me', 'Sam', 'Sam Ortiz')).toEqual(['You', 'Sam', 'Sam O.'])
    expect(named('Me', 'Sam', 'Sam 🌻')).toEqual(['You', 'Sam', 'Sam 🌻.'])
    expect(named('Me', 'Ben', 'Ben', 'Sam Lee', 'Sam Long')).toEqual(['You', 'Ben', 'Ben 2', 'Sam L.', 'Sam L. 2'])
    expect(named('Me', null, null)).toEqual(['You', 'A friend', 'A friend 2'])
    expect(named('Me', 'Maximiliana-Alexandrina-Sophie')).toEqual([
      'You',
      'Maximiliana-Alexandrina-Sophie',
    ])
    for (const none of [null, '', '   ']) expect(named('Me', none)[1]).toMatch(/\w/)
  })
})

describe('the words', () => {
  it('count one as one', () => {
    expect([days(0), days(1), days(2)]).toEqual(['0 days', '1 day', '2 days'])
    expect(dayChip(1)).toBe('Day 1 together')
  })

  it('are the same in a push', () => {
    for (let of = 2; of <= 6; of++)
      for (let i = 0; i <= of; i++) expect(pushLine({ in: i, of })).toBe(inLine({ in: i, of }))
    const s = { n: 13, in: 0, of: 1, waiting: true, repair: null }
    for (const words of [
      eveningBody({ ...s, circle: false }),
      morningBody({ ...s, circle: false }),
    ])
      expect(words).not.toMatch(/circle|everyone|together|\d of/i)
  })
})

// ---------------------------------------------------------------- the places at the fire
type Box = { l: number; t: number; r: number; b: number }
const part = ([x, y, w, h]: readonly number[], [l, t, r, b]: readonly number[]): Box => ({
  l: x + w * l,
  t: y + h * t,
  r: x + w * r,
  b: y + h * b,
})
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) *
  Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))
const FLAMES: Box = { l: 125, t: 157, r: 175, b: 230 }

describe('the places at the fire', () => {
  it.each([1, 2, 3, 4, 5, 6])('%i: everyone inside the scene, every face clear', (n) => {
    const slots = SHEEP_SLOTS[n]
    expect(slots).toHaveLength(n)
    slots.forEach((slot, i) => {
      const body = part(slot, BODY)
      const head = part(slot, HEAD)
      expect(Math.min(body.l, body.t, 299 - body.r, 262 - body.b)).toBeGreaterThanOrEqual(0)
      // drawn after it, so in front of it: everyone nearer, and for the back row the fire
      slots.slice(0, i).forEach((front) => expect(overlap(head, part(front, BODY))).toBe(0))
      expect(overlap(head, FLAMES)).toBe(0)
    })
  })

  it('six stay on one line, and an old circle of eight gets a second', () => {
    const row = (n: number) => linesOf(Array.from({ length: n })).map((l) => l.length)
    expect([row(1), row(6), row(8)]).toEqual([[1], [6], [6, 2]])
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('%i: the row of portraits fits the panel', (n) => {
    expect(Math.min(n, PER_LINE) * rowPitch(n)).toBeLessThanOrEqual(275)
    expect(rowPitch(n)).toBeGreaterThanOrEqual(41 + 3) // ring and badge never touch the next one
  })
})
