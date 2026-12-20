import { describe, expect, it } from '@jest/globals'
import {
  fireCopy,
  firstName,
  isBonfire,
  litCount,
  litTimeLabel,
  newlyLit,
  withCheered,
  withLit,
  withNudged,
  withPrayed,
  SHEEP_SLOTS,
  type CircleTonight,
  type TonightMember,
} from './circle-fire'

const member = (i: number, lit: boolean): TonightMember => ({
  userId: `u${i}`,
  displayName: `Member ${i}`,
  joinedAt: '2026-12-01T00:00:00Z',
  lit,
  litAt: lit ? '2026-12-19T19:40:00Z' : null,
  nudged: false,
})
const circle = (size: number, lit: number): TonightMember[] =>
  Array.from({ length: size }, (_, i) => member(i, i < lit))

describe('bonfire rule: every shown member lit', () => {
  it.each([2, 3, 4, 5, 6])('burns only when all %i members are lit', (size) => {
    expect(isBonfire(circle(size, size))).toBe(true)
    for (let lit = 0; lit < size; lit++) expect(isBonfire(circle(size, lit))).toBe(false)
  })

  it('never burns for an empty circle', () => expect(isBonfire([])).toBe(false))

  it('counts the lit members and words the card with the member count', () => {
    expect(litCount(circle(6, 4))).toBe(4)
    expect(fireCopy(circle(6, 4))).toEqual({
      title: 'Tonight’s fire',
      subtitle: '4 of 6 shepherds have lit it',
    })
    expect(fireCopy(circle(3, 2)).subtitle).toBe('2 of 3 shepherds have lit it')
    expect(fireCopy(circle(6, 6))).toEqual({
      title: 'Bonfire night',
      subtitle: 'Everyone is here. Bonfire!',
    })
    expect(fireCopy(circle(2, 2)).title).toBe('Bonfire night')
  })
})

describe('copy helpers', () => {
  it('uses first names', () => {
    expect(firstName('Rachel Green')).toBe('Rachel')
    expect(firstName(null)).toBe('A shepherd')
    expect(firstName('   ')).toBe('A shepherd')
  })

  it("formats the caller's lit time like the reference", () => {
    const d = new Date(2026, 11, 19, 7, 40).toISOString()
    expect(litTimeLabel(d)).toBe('You lit the fire at 7:40 am')
    expect(litTimeLabel(new Date(2026, 11, 19, 0, 5).toISOString())).toBe(
      'You lit the fire at 12:05 am',
    )
    expect(litTimeLabel(new Date(2026, 11, 19, 21, 0).toISOString())).toBe(
      'You lit the fire at 9:00 pm',
    )
    expect(litTimeLabel(null)).toBe('You lit the fire')
  })
})

describe('optimistic updates', () => {
  const base: CircleTonight = {
    circleId: 'c',
    memberCount: 3,
    streak: 2,
    members: circle(3, 1),
    prayer: {
      id: 'p',
      body: 'x',
      userId: 'u1',
      authorName: 'R',
      prayedCount: 3,
      prayerUserIds: ['a', 'b', 'c'],
      newCount: 2,
    },
    praise: { id: 'q', body: 'y', userId: 'u2', authorName: 'G', cheerCount: 5, cheered: false },
  }

  it('lights only the caller, once, and keeps the original time on a repeat', () => {
    const a = withLit(base, 'u2', '2026-12-19T20:00:00Z')
    expect(a.members.map((m) => m.lit)).toEqual([true, false, true])
    const again = withLit(a, 'u2', '2026-12-19T21:00:00Z')
    expect(again.members[2].litAt).toBe('2026-12-19T20:00:00Z')
    expect(base.members[2].lit).toBe(false) // not mutated
  })

  it('prays once: count + 1, new tag - 1, and a repeat changes nothing', () => {
    const a = withPrayed(base, 'p', 'me')
    expect(a.prayer).toMatchObject({ prayedCount: 4, newCount: 1 })
    expect(withPrayed(a, 'p', 'me')).toBe(a)
    expect(withPrayed(base, 'other-request', 'me')).toBe(base)
  })

  it('cheers once', () => {
    const a = withCheered(base, 'q')
    expect(a.praise).toMatchObject({ cheered: true, cheerCount: 6 })
    expect(withCheered(a, 'q')).toBe(a)
  })

  it('finds who lit while you watched', () => {
    const before = circle(3, 1)
    const after = circle(3, 1).map((m, i) => (i === 1 ? { ...m, lit: true } : m))
    expect(newlyLit(before, after).map((m) => m.userId)).toEqual(['u1'])
    expect(newlyLit(before, before)).toEqual([])
  })
})

describe('withNudged', () => {
  it('locks only the nudged member, without touching anyone else', () => {
    const t = { members: circle(3, 1) } as CircleTonight
    const next = withNudged(t, 'u2')
    expect(next.members.map((m) => m.nudged)).toEqual([false, false, true])
    expect(next.members[0]).toBe(t.members[0])
  })
})

describe('SHEEP_SLOTS', () => {
  it('has one slot per member for a circle of 1 to 6, you first and the back row smaller', () => {
    for (let n = 1; n <= 6; n++) {
      expect(SHEEP_SLOTS[n]).toHaveLength(n)
      if (n > 2) expect(SHEEP_SLOTS[n][n - 1][2]).toBeLessThan(SHEEP_SLOTS[n][0][2])
    }
  })
})
