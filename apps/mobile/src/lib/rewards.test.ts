import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { emptyState } from './quests'
import {
  bindRewards,
  farmAt,
  getRewards,
  getRewardState,
  groupGiftsByDay,
  noteFarm,
  rewardsOf,
  seedWords,
  setBag,
  setGiftsOn,
  WEEKLY_GIFTS,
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
  week: { week: '2026-12-20', n: { 'read-word': 2, pray: 3, 'circle-fire': 9 } },
  ...more,
})
beforeEach(() => {
  bindRewards(null)
  setGiftsOn(false)
  for (const k in mockDisk) delete mockDisk[k]
})

describe('what is given', () => {
  it('is not said while the server is not known to give gifts', () => {
    expect(rewardsOf({ on: false, bag: null }, NOW)).toBeNull()
    expect(rewardsOf({ on: false, bag: bag() }, NOW)).toBeNull()
    expect(getRewards(NOW)).toBeNull()
  })

  it('is one mixed seed each, five for a week, and one of the best crop for reading five days', () => {
    for (const b of [null, bag()]) {
      const r = rewardsOf({ on: true, bag: b }, NOW)!
      expect(
        [r.goal, r.quest, r.crate, r.reflection, r.lesson].map((x) => [x.words, x.name]),
      ).toEqual(Array(5).fill(['1 mixed seed', '']))
      expect(r.weekly.pray.words).toBe('5 mixed seeds')
      expect(r.weekly['circle-fire'].words).toBe('5 mixed seeds')
      expect(r.weekly['read-word'].words).toMatch(/^1 (?!mixed).* seed$/)
      expect(r.weekly['read-word'].name).not.toBe('')
    }
  })

  it('mirrors the migrations', () => {
    const read = (f: string) => readFileSync(`../../supabase/migrations/${f}.sql`, 'utf8')
    const sql = read('20261227120000_reward_amounts'),
      week = read('20261227130000_content_schedule'),
      before = read('20261225130000_pasture_gifts')
    expect(week).toContain(
      `case goal.kind when 'read-word' then '{"rich": 1}'::jsonb else '{"mixed": 5}' end`,
    )
    const { 'read-word': best, ...others } = WEEKLY_GIFTS
    expect(best).toEqual({ rich: 1 })
    for (const g of Object.values(others)) expect(g).toEqual({ mixed: 5 })
    for (const [text, ref] of [
      [week, `'crate:' || p_day`],
      [sql, `'minutes:' || p_day`],
      [sql, `'onboarding-lesson'`],
      [before, `'goal:' || p_day`],
      [before, `'session:' || p_day`],
      [before, `'reflection:' ||`],
    ])
      expect(text).toMatch(new RegExp(`${ref.replace(/[|']/g, '\\$&')}[^\\n]*'{"mixed": 1}'`))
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
  const READ = { id: 'read-word', target: 5 } as const
  const quests = { ...emptyState(NOW), readDays: ['a', 'b', 'c'] }
  it('is the server’s count, which is what pays', () => {
    const s = { on: true, bag: bag() }
    expect(weeklyCount(s, quests, READ, NOW)).toBe(2)
    expect(weeklyCount(s, quests, { id: 'circle-fire', target: 5 }, NOW)).toBe(5) // never past the target
  })
  it('is the phone’s own before gifts, and in a week the server has not answered for', () => {
    expect(weeklyCount({ on: false, bag: bag() }, quests, READ, NOW)).toBe(3)
    expect(weeklyCount({ on: true, bag: null }, quests, READ, NOW)).toBe(3)
    // a server that does not count this kind yet
    expect(weeklyCount({ on: true, bag: bag() }, quests, { id: 'verse', target: 3 }, NOW)).toBe(0)
    const old = bag({ week: { ...bag().week!, week: '2026-12-13' } })
    expect(weeklyCount({ on: true, bag: old }, quests, READ, NOW)).toBe(3)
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
        row('weekly:2026-12-13:read-word', 'weekly', { rich: 1 }, NOW, true),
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
          'From your week: 1 rich packet',
          'From your crates: 1 good packet',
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
    expect(getRewardState()).toMatchObject({ on: true, bag: { mixed: 4 } })
    expect(getRewards(NOW)?.goal.words).toBe('1 mixed seed')
    bindRewards('u2')
    expect(getRewardState().bag).toBeNull()
    bindRewards('u1')
    expect(getRewardState().bag?.mixed).toBe(4)
  })
  it('remembers across a relaunch that the server gives gifts', () => {
    jest.resetModules()
    const again = () => require('./rewards') as typeof import('./rewards')
    expect(again().getRewardState().on).toBe(false)
    again().setGiftsOn(true)
    jest.resetModules()
    expect(again().getRewardState().on).toBe(true)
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
  it('says how many', () => {
    expect([seedWords(1), seedWords(2)]).toEqual(['1 mixed seed', '2 mixed seeds'])
  })
})
