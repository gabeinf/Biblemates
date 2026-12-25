import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { PA } from '@biblemates/pasture'
import { HATS, NECKS } from './sheepLook'

const mockStore = new Map<string, string>()
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockStore.get(k) ?? null,
  setItem: (k: string, v: string) => void mockStore.set(k, v),
}))

import {
  bindSeason,
  collectable,
  getSeason,
  goalFraction,
  running,
  seasonWords,
  setSeason,
  stopState,
  timeLeft,
  type Season,
  type SeasonState,
} from './season'

const SEASON: Season = {
  id: 'road',
  title: 'The Road',
  starts: '2026-12-14T05:00:00+00:00',
  ends: '2027-01-04T05:00:00+00:00',
  stops: 14,
  rewards: Array.from({ length: 14 }, () => ({ coins: 20 })),
  levels: [
    { need: 30, gift: { coins: 50 } },
    { need: 100, gift: { rich: 5 } },
    { need: 300, gift: { coins: 100 } },
  ],
}
const walk = (over: Partial<SeasonState> = {}): SeasonState => ({
  season: SEASON,
  days: 3,
  got: [1],
  total: 40,
  ...over,
})
const NOW = new Date('2026-12-20T12:00:00Z')

beforeEach(() => {
  mockStore.clear()
  bindSeason(null)
  bindSeason('u1')
})

describe('the season', () => {
  it('runs between two moments that are the same everywhere', () => {
    const at = (iso: string) => running(walk(), new Date(iso)) !== null
    expect(at('2026-12-14T04:59:59Z')).toBe(false)
    expect(at('2026-12-14T00:00:00-05:00')).toBe(true) // midnight in New York
    expect(at('2026-12-14T18:00:00+13:00')).toBe(true) // the same moment in Auckland
    expect(at('2027-01-04T04:59:59Z')).toBe(true)
    expect(at('2027-01-04T05:00:00Z')).toBe(false)
    expect(running(null, NOW)).toBeNull()
    expect(running(undefined, NOW)).toBeNull()
    expect(running(walk({ season: null }), NOW)).toBeNull()
  })

  it('says the time left, to the minute at the very end', () => {
    const before = (min: number) =>
      timeLeft(SEASON.ends, new Date(Date.parse(SEASON.ends) - min * 60_000))
    expect(before(9 * 1440 + 21 * 60)).toBe('9d 21h left')
    expect(before(61)).toBe('0d 1h left')
    expect(before(12)).toBe('12m left')
    expect(before(-5)).toBe('0m left')
  })

  it('has a dot for what can be collected, and for nothing else', () => {
    expect([1, 2, 3, 4].map((n) => stopState(walk(), n))).toEqual([
      'got',
      'ready',
      'ready',
      'ahead',
    ])
    expect(collectable(walk(), NOW)).toBe(2)
    expect(collectable(walk({ got: [1, 2, 3] }), NOW)).toBe(0)
    expect(collectable(walk({ days: 0, got: [] }), NOW)).toBe(0)
    expect(collectable(walk(), new Date(SEASON.ends))).toBe(0) // given by the server from then on
    expect(collectable(undefined, NOW)).toBe(0)
  })

  it('fills an equal part of the bar for each level', () => {
    const f = (n: number) => goalFraction(n, SEASON.levels)
    expect([0, 15, 30, 65, 100, 200, 300, 999].map(f)).toEqual(
      [0, 1 / 6, 1 / 3, 1 / 2, 2 / 3, 5 / 6, 1, 1].map((v) => expect.closeTo(v)),
    )
  })

  it('names every kind of reward, also one from the future', () => {
    expect(seasonWords({ coins: 20 })).toBe('20 coins')
    expect(seasonWords({ rich: 3 })).toBe('3 rich packets')
    expect(seasonWords({ starlantern: 1 })).toBe('Star lantern')
    expect(seasonWords({ wear: 'neck:wreath' })).toBe('Evergreen wreath')
    expect(seasonWords({ snowman: 1 } as never)).toBe('A surprise')
  })
})

describe('the first season in SQL', () => {
  const { readFileSync } = jest.requireActual('node:fs') as {
    readFileSync: (path: string, encoding: string) => string
  }
  const sql = readFileSync('../../supabase/migrations/20261225150000_seasons.sql', 'utf8')
  it('gives only what this app can show', () => {
    const [rewards, levels] = [...sql.matchAll(/^ {2}'(\[[\s\S]*?\])'/gm)].map(
      (m) => JSON.parse(m[1]!) as (Season['rewards'][number] & { gift?: object })[],
    )
    expect(rewards).toHaveLength(14)
    for (const g of [...rewards!, ...levels!.map((l) => l.gift!)]) {
      expect(seasonWords(g)).not.toBe('A surprise')
      const [kind, id] = ((g as { wear?: string }).wear ?? '').split(':')
      if (kind) expect(kind === 'hat' ? HATS : NECKS).toContain(id)
      else
        for (const k of Object.keys(g))
          expect(k in PA.D || ['coins', 'rich'].includes(k)).toBe(true)
    }
  })
})

describe('the copy on the phone', () => {
  it('is there after a restart, for its own player only', () => {
    setSeason('u1', walk())
    bindSeason(null)
    bindSeason('u2')
    expect(getSeason()).toBeUndefined()
    bindSeason('u1')
    expect(getSeason()).toEqual(walk())
    setSeason('u2', walk({ days: 9 })) // an answer that lands after a switch of accounts
    expect(getSeason()!.days).toBe(3)
  })

  it('never goes back: an answer from before a tap does not undo it', () => {
    setSeason('u1', walk({ got: [1, 2], total: 41 }))
    setSeason('u1', walk({ got: [1], total: 40 }))
    expect(getSeason()).toMatchObject({ got: [1, 2], total: 41 })
  })

  it('follows the server to the next season, to none, and to no seasons at all', () => {
    setSeason('u1', walk())
    setSeason('u1', walk({ season: { ...SEASON, id: 'next' }, days: 0, got: [], total: 2 }))
    expect(getSeason()).toMatchObject({ days: 0, got: [], total: 2 })
    setSeason('u1', walk({ season: null, days: 0, got: [], total: 0 }))
    expect(getSeason()!.season).toBeNull()
    setSeason('u1', null)
    expect(getSeason()).toBeNull()
  })

  it('is forgotten when it cannot be read', () => {
    for (const bad of ['{', '[]', '5']) {
      mockStore.set('season_v1_u3', bad)
      bindSeason(null)
      bindSeason('u3')
      expect(getSeason()).toBeUndefined()
    }
  })
})
