import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { emptyState, WEEKLY_QUESTS } from './quests'
import { emptyBase } from './reading-state'
import {
  bindRewards,
  CRATE_GIFTS,
  farmAt,
  getRewards,
  getRewardState,
  groupGiftsByDay,
  noteFarm,
  readingPays,
  rewardsOf,
  seedWords,
  setBag,
  setGiftsOn,
  weeklyCount,
  type Bag,
} from './rewards'

const mockDisk: Record<string, string> = {}
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockDisk[k] ?? null,
  setItem: (k: string, v: string) => void (mockDisk[k] = v),
}))
const { readFileSync } = jest.requireActual('node:fs') as {
  readFileSync: (path: string, encoding: string) => string
}

const NOW = new Date(2026, 11, 24, 12) // a Thursday; its week began on Sunday the 20th
const bag = (more: Partial<Bag> = {}): Bag => ({
  mixed: 4,
  farm: { day: 3, fd: 20811, ch: 2 },
  week: { week: '2026-12-20', n: { 'read-word': 2, pray: 3, 'circle-fire': 9 }, tree: true },
  ...more,
})
const words = (on: boolean, b: Bag | null = null) => {
  const r = rewardsOf({ on, bag: b }, NOW)
  return {
    each: [r.goal, r.quest, r.reading, r.reflection, r.day, r.lesson].map((x) => x.words),
    crates: r.crates.map((x) => x.words),
    weekly: WEEKLY_QUESTS.map((w) => r.weekly[w.id].words),
    all: r.allWeekly?.words,
  }
}

beforeEach(() => {
  bindRewards(null)
  setGiftsOn(false)
  for (const k in mockDisk) delete mockDisk[k]
})

describe('what is given', () => {
  it('is the old seeds until the server gives gifts', () => {
    expect(words(false)).toEqual({
      each: ['5 seeds', '5 seeds', '15 seeds', '5 seeds', '10 seeds', '5 seeds'],
      crates: ['10 seeds', '20 seeds', '40 seeds'],
      weekly: ['25 seeds', '15 seeds', '30 seeds'],
      all: undefined,
    })
  })

  it('is packets for the farm from then on', () => {
    const w = words(true, bag())
    expect(w.each).toEqual(Array(6).fill('1 mixed seed'))
    expect(w.crates).toEqual([
      '1 mixed seed',
      '2 mixed seeds',
      expect.stringMatching(/^1 (?!mixed)/),
    ])
    expect(new Set(w.weekly).size).toBe(3)
    for (const x of w.weekly) expect(x).toMatch(/^5 .* seeds$/)
    expect(w.all).toMatch(/^1 .* tree sapling$/)
  })

  it('offers a rich packet for all three once six saplings are won', () => {
    const w = words(true, bag({ week: { ...bag().week!, tree: false } }))
    expect(w.all).toMatch(/^5 .* seeds$/)
    expect(w.weekly).not.toContain(w.all)
  })

  it('mirrors the migration', () => {
    const sql = readFileSync('../../supabase/migrations/20261225130000_pasture_gifts.sql', 'utf8')
    CRATE_GIFTS.forEach((c, i) =>
      expect(sql).toMatch(
        new RegExp(
          `p_tier = ${i} then need := \\d; gift := '${JSON.stringify(c).replace(':', ': ')}'`,
        ),
      ),
    )
    for (const q of WEEKLY_QUESTS) expect(sql).toContain(`('${q.id}', ${q.target})`)
    expect(sql).toContain(`|| goal.id, '{"rich": 5}'`)
    for (const ref of [
      `'goal:' || p_day`,
      `'session:' || p_day`,
      `'read:' || p_day`,
      `'reflection:' ||`,
    ])
      expect(sql).toMatch(new RegExp(`${ref.replace(/[|']/g, '\\$&')}[^\\n]*'{"mixed": 1}'`))
  })
})

describe('the farm’s day', () => {
  it('counts the days it was not opened', () => {
    expect(farmAt(bag(), NOW)).toEqual({ day: 3, ch: 2 })
    expect(farmAt(bag(), new Date(2026, 11, 27, 12))).toEqual({ day: 6, ch: 2 })
    expect(farmAt(bag(), new Date(2026, 11, 27, 5))).toEqual({ day: 5, ch: 2 }) // not yet 6 AM
    expect(farmAt(null, NOW)).toEqual({ day: 1, ch: 1 })
  })
})

describe('weekly progress', () => {
  const quests = { ...emptyState(NOW), readDays: ['a', 'b', 'c'] }
  it('is the server’s count, which is what pays', () => {
    const s = { on: true, bag: bag() }
    expect(weeklyCount(s, quests, 'read-word', NOW)).toBe(2)
    expect(weeklyCount(s, quests, 'circle-fire', NOW)).toBe(5) // never past the target
  })
  it('is the phone’s own before gifts, and in a week the server has not answered for', () => {
    expect(weeklyCount({ on: false, bag: bag() }, quests, 'read-word', NOW)).toBe(3)
    expect(weeklyCount({ on: true, bag: null }, quests, 'read-word', NOW)).toBe(3)
    const old = bag({ week: { ...bag().week!, week: '2026-12-13' } })
    expect(weeklyCount({ on: true, bag: old }, quests, 'read-word', NOW)).toBe(3)
  })
})

describe('a chapter', () => {
  const read = { ...emptyBase(), log: [{ day: '2026-12-24', book: 'JHN', chapter: 3 }] }
  it('gives something once a day, and always did before gifts', () => {
    expect(readingPays({ on: true, bag: null }, emptyBase(), NOW)).toBe(true)
    expect(readingPays({ on: true, bag: null }, read, NOW)).toBe(false)
    expect(readingPays({ on: false, bag: null }, read, NOW)).toBe(true)
    // a study day finished earlier took the day's seed
    expect(readingPays({ on: true, bag: bag({ read: '2026-12-24' }) }, emptyBase(), NOW)).toBe(
      false,
    )
    expect(readingPays({ on: true, bag: bag({ read: '2026-12-23' }) }, emptyBase(), NOW)).toBe(true)
  })
})

describe('the list of gifts', () => {
  const row = (ref: string, source: string, contents: object, at: Date, claimed = false) => ({
    ref,
    source,
    contents,
    created_at: at.toISOString(),
    claimed_at: claimed ? at.toISOString() : null,
  })
  it('names what waits, and keeps to the kind for what was collected in another season', () => {
    const days = groupGiftsByDay(
      [
        row('weekly:2026-12-20:pray', 'weekly', { rich: 5 }, NOW),
        row('weekly:2026-12-13:pray', 'weekly', { rich: 5 }, NOW, true),
        row('crate:x:2', 'quest', { good: 1 }, NOW, true),
        row('old-seeds', 'old', { mixed: 20 }, new Date(2026, 11, 23, 9), true),
      ],
      { day: 1, ch: 3 },
    )
    expect(days.map((d) => [d.day, d.gifts.map((g) => `${g.from}: ${g.words}`)])).toEqual([
      [
        '2026-12-24',
        [
          'From your week: 5 cabbage seeds',
          'From your week: 5 rich packets',
          'From your quests: 1 good packet',
        ],
      ],
      ['2026-12-23', ['Barnaby, for your old seeds: 20 mixed seeds']],
    ])
  })
})

describe('the store', () => {
  it('remembers per player what the bag held', () => {
    bindRewards('u1')
    setGiftsOn(true)
    setBag('u1', bag())
    setBag('u2', bag({ mixed: 99 })) // an answer for someone who has left
    expect(getRewardState()).toMatchObject({ on: true, known: true, bag: { mixed: 4 } })
    expect(getRewards(NOW).goal.words).toBe('1 mixed seed')
    bindRewards('u2')
    expect(getRewardState().bag).toBeNull()
    bindRewards('u1')
    expect(getRewardState().bag?.mixed).toBe(4)
  })
  it('says when the server has told which rewards it gives', async () => {
    jest.resetModules()
    const again = () => require('./rewards') as typeof import('./rewards')
    const first = again()
    expect(first.getRewardState()).toMatchObject({ on: false, known: false })
    first.setGiftsOn(false) // no migration: still an answer
    expect(first.getRewardState().known).toBe(true)
    jest.resetModules()
    expect(again().getRewardState()).toMatchObject({ on: false, known: true }) // a relaunch
  })
  it('takes what the pasture shows on leaving it', () => {
    noteFarm({ mixed: 9, farm: { day: 9, fd: 1, ch: 1 } }) // nobody signed in
    expect(getRewardState().bag).toBeNull()
    bindRewards('u1')
    setBag('u1', bag())
    noteFarm({ mixed: 7, farm: { day: 4, fd: 20811, ch: 2 } })
    expect(getRewardState().bag).toMatchObject({
      mixed: 7,
      farm: { day: 4 },
      week: { week: '2026-12-20' },
    })
  })
  it('says seeds the way the server gives them', () => {
    expect([seedWords(false, 1), seedWords(true, 1), seedWords(true, 2)]).toEqual([
      '1 seeds',
      '1 mixed seed',
      '2 mixed seeds',
    ])
  })
})
