import { describe, expect, it } from '@jest/globals'
import {
  SEASON,
  claimCrate,
  completeQuest,
  countDay,
  crateStatus,
  cratesOf,
  dayKey,
  doneCount,
  emptyState,
  harvestMessage,
  msUntilMidnight,
  msUntilNextReset,
  parseState,
  recordChapterRead,
  rollover,
  seasonProgress,
  setCircle,
  settleClaim,
  timeLeftLabel,
  weekKey,
  weeklyProgress,
  type DailyQuestId,
  type QuestState,
} from './quests'

const FRI = new Date(2026, 11, 18, 9, 0) // Friday 2026-12-18
const IDS: DailyQuestId[] = [
  'read-luke-2',
  'answer-question',
  'memorize-verse',
  'practice-gratitude',
  'circle-prayed',
]

const RACHEL = { who: 'Rachel', whoId: 'r', line: 'Exam' }
/** A state with the first `n` daily quests finished on FRI, with a Circle quest or without. */
function withDone(n: number, circle: QuestState['circle'] = RACHEL): QuestState {
  return IDS.slice(0, n).reduce((s, id) => completeQuest(s, id, FRI).state, {
    ...emptyState(FRI),
    circle,
  })
}
const crates = (s: QuestState) => cratesOf(s).map((c) => crateStatus(s, c.tier))

describe('daily reset (local midnight)', () => {
  it('keeps today at 23:59:59 and resets at 00:00:00', () => {
    const s = withDone(3)
    expect(rollover(s, new Date(2026, 11, 18, 23, 59, 59))).toBe(s)
    const next = rollover(s, new Date(2026, 11, 19, 0, 0, 0))
    expect(next.day).toBe('2026-12-19')
    expect(next.done).toEqual([])
    expect(next.claimed).toEqual([])
  })

  it('resets across a month and a year boundary', () => {
    expect(dayKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
    expect(
      rollover(emptyState(new Date(2026, 11, 31, 23, 59)), new Date(2027, 0, 1, 0, 0)).day,
    ).toBe('2027-01-01')
  })

  it('counts down to the next local midnight', () => {
    expect(msUntilMidnight(new Date(2026, 11, 18, 23, 59, 0))).toBe(60_000)
    expect(msUntilMidnight(new Date(2026, 11, 18, 0, 0, 0))).toBe(24 * 3600_000)
    expect(timeLeftLabel(20 * 3600_000 + 11 * 60_000 + 59_000)).toBe('20 hrs 11 min left')
    expect(timeLeftLabel(-5)).toBe('0 hrs 0 min left')
  })

  it('keeps a crate that was opened before midnight pending, so it still pays', () => {
    const opened = claimCrate(withDone(2), 0, FRI)!
    const next = rollover(opened, new Date(2026, 11, 19, 8, 0))
    expect(next.claimed).toEqual([])
    expect(next.pending).toEqual([{ day: '2026-12-18', tier: 0, done: 2 }])
  })
})

describe('weekly reset (Sunday evening)', () => {
  it.each([
    [new Date(2026, 11, 19, 23, 59), '2026-12-13'], // Saturday night: still last week
    [new Date(2026, 11, 20, 0, 0), '2026-12-13'], // Sunday just after midnight
    [new Date(2026, 11, 20, 17, 59, 59), '2026-12-13'], // Sunday 17:59:59
    [new Date(2026, 11, 20, 18, 0, 0), '2026-12-20'], // Sunday 18:00 resets
    [new Date(2026, 11, 21, 8, 0), '2026-12-20'], // Monday
    [new Date(2027, 0, 2, 12, 0), '2026-12-27'], // across the new year
  ])('%s is in the week of %s', (d, week) => {
    expect(weekKey(d)).toBe(week)
  })

  it('clears weekly progress at Sunday 18:00 but keeps the daily day', () => {
    const sun = new Date(2026, 11, 20, 17, 59)
    let s = recordChapterRead(emptyState(sun), 'JHN', 1, sun).state
    s = countDay(s, 'circle-fire', sun)
    expect(s.readDays).toHaveLength(1)
    expect(rollover(s, new Date(2026, 11, 20, 17, 59, 59)).readDays).toHaveLength(1)
    const after = rollover(s, new Date(2026, 11, 20, 18, 0))
    expect(after.readDays).toEqual([])
    expect(after.fireNights).toEqual([])
    expect(after.prayDays).toEqual([])
  })

  it('counts each reading day once and caps progress at the target', () => {
    let s = emptyState(FRI)
    s = recordChapterRead(s, 'JHN', 1, FRI).state
    s = recordChapterRead(s, 'JHN', 2, FRI).state
    expect(weeklyProgress(s, { id: 'read-word', target: 5 })).toBe(1)
    s = { ...s, readDays: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }
    expect(weeklyProgress(s, { id: 'read-word', target: 5 })).toBe(5)
  })
})

describe('next reset', () => {
  it('is midnight on most days and Sunday 18:00 when that comes first', () => {
    expect(msUntilNextReset(new Date(2026, 11, 18, 9, 0))).toBe(15 * 3600_000) // Friday: midnight
    expect(msUntilNextReset(new Date(2026, 11, 20, 17, 0))).toBe(3600_000) // Sunday 17:00: the weekly reset
    expect(msUntilNextReset(new Date(2026, 11, 20, 18, 0))).toBe(6 * 3600_000) // Sunday 18:00 sharp: next is midnight
    expect(msUntilNextReset(new Date(2026, 11, 20, 23, 0))).toBe(3600_000)
  })
})

describe('crate thresholds', () => {
  it.each([
    [0, ['locked', 'locked', 'locked'], ['locked', 'locked', 'locked']],
    [1, ['locked', 'locked', 'locked'], ['locked', 'locked', 'locked']],
    [2, ['ready', 'locked', 'locked'], ['ready', 'locked', 'locked']],
    [3, ['ready', 'locked', 'locked'], ['ready', 'ready', 'locked']],
    [4, ['ready', 'ready', 'locked'], ['ready', 'ready', 'ready']],
    [5, ['ready', 'ready', 'ready'], ['ready', 'ready', 'ready']],
  ])('with %i done: 2, 4 and 5 with a Circle quest, else 2, 3 and 4', (n, five, four) => {
    expect(crates(withDone(n))).toEqual(five)
    expect(crates(withDone(n, null))).toEqual(four)
    expect(doneCount(withDone(n))).toBe(n)
    expect(doneCount(withDone(n, null))).toBe(Math.min(n, 4)) // no card, no count
  })

  it('writes the harvest message for every count', () => {
    const said = (circle: QuestState['circle']) =>
      [0, 1, 2, 3, 4].map((n) => harvestMessage(withDone(n, circle)).split(' ')[0])
    expect(said(RACHEL)).toEqual(['2', '1', '2', '1', '1'])
    expect(said(null)).toEqual(['2', '1', '1', '1', 'Every'])
    expect(harvestMessage(withDone(3))).toBe('1 more quest to open the next crate')
    expect(harvestMessage(withDone(0))).toBe('2 more quests to open the next crate')
    expect(harvestMessage(withDone(5))).toBe('Every crate is yours today!')
  })

  it('matches the thresholds in the claim_quest_crate SQL: the lowest a phone may ask for', () => {
    const sql: string = require('fs').readFileSync(
      '../../supabase/migrations/20261227130000_content_schedule.sql',
      'utf8',
    )
    for (const c of cratesOf(emptyState(FRI)))
      expect(sql).toContain(`p_tier = ${c.tier} then need := ${c.need};`)
  })
})

describe('the Circle quest comes and goes', () => {
  const none = { team: true, circle: null }
  it('never locks a crate that was ready, and the server accepts what it then asks for', () => {
    const prayed = completeQuest({ ...withDone(1), circle: RACHEL }, 'circle-prayed', FRI).state
    expect(crates(prayed)).toEqual(['ready', 'locked', 'locked'])
    const gone = setCircle(prayed, none, FRI) // answered: one card quest is done
    expect(doneCount(gone)).toBe(1)
    expect(crates(gone)).toEqual(['ready', 'locked', 'locked'])
    expect(claimCrate(gone, 0, FRI)!.pending).toEqual([{ day: '2026-12-18', tier: 0, done: 2 }])

    const three = setCircle(withDone(3, null), { team: true, circle: RACHEL }, FRI)
    expect(crates(three)).toEqual(['ready', 'ready', 'locked']) // three were enough before it came
    expect(harvestMessage(three)).toBe('2 more quests to open the next crate')
  })

  it('asks in the numbers of an older server too, which opens crates at 2, 4 and 5', () => {
    const four = withDone(4, null)
    expect([0, 1, 2].map((t) => claimCrate(four, t, FRI)!.pending[0].done)).toEqual([4, 4, 5])
    expect(claimCrate(withDone(3, null), 1, FRI)!.pending[0].done).toBe(4)
  })

  it('is the same object when nothing changed, and starts the next day clean', () => {
    const s = setCircle(withDone(3, null), { team: true, circle: RACHEL }, FRI)
    expect(setCircle(s, { team: true, circle: { ...RACHEL } }, FRI)).toBe(s)
    const next = rollover(s, new Date(2026, 11, 19))
    expect(crates(next)).toEqual(['locked', 'locked', 'locked'])
    expect(next.circle).toEqual(RACHEL)
  })
})

describe('finishing quests', () => {
  it('finishes a quest once; a repeat changes nothing', () => {
    const first = completeQuest(emptyState(FRI), 'answer-question', FRI)
    expect(first.completed).toBe(true)
    const again = completeQuest(first.state, 'answer-question', FRI)
    expect(again.completed).toBe(false)
    expect(again.state).toBe(first.state)
  })

  it('finishes Read Luke 2 only on LUK 2, but any chapter counts as a reading day', () => {
    const other = recordChapterRead(emptyState(FRI), 'LUK', 3, FRI)
    expect(other.completed).toBe(false)
    expect(other.state.readDays).toEqual(['2026-12-18'])
    const luke = recordChapterRead(other.state, 'LUK', 2, FRI)
    expect(luke.completed).toBe(true)
    expect(luke.state.done).toEqual(['read-luke-2'])
  })

  it('rolls the day over before recording, so a quest after midnight lands on the new day', () => {
    const yesterday = withDone(2)
    const r = completeQuest(yesterday, 'memorize-verse', new Date(2026, 11, 19, 0, 5))
    expect(r.state.day).toBe('2026-12-19')
    expect(r.state.done).toEqual(['memorize-verse'])
  })
})

describe('double claim', () => {
  it('pays a ready crate once; the second tap is refused', () => {
    const first = claimCrate(withDone(2), 0, FRI)!
    expect(first.claimed).toEqual([0])
    expect(first.pending).toEqual([{ day: '2026-12-18', tier: 0, done: 2 }])
    expect(claimCrate(first, 0, FRI)).toBeNull()
  })

  it('refuses a locked crate and an unknown tier', () => {
    expect(claimCrate(withDone(1), 0, FRI)).toBeNull()
    expect(claimCrate(withDone(4), 2, FRI)).toBeNull()
    expect(claimCrate(withDone(5), 3, FRI)).toBeNull()
  })

  it('opens each tier on its own, and every tier again the next day', () => {
    let s = withDone(5)
    for (const c of cratesOf(s)) s = claimCrate(s, c.tier, FRI)!
    expect(crates(s)).toEqual(['claimed', 'claimed', 'claimed'])
    expect(s.pending).toHaveLength(3)
    const tomorrow = new Date(2026, 11, 19, 7, 0)
    const fresh = completeQuest(
      completeQuest(s, 'read-luke-2', tomorrow).state,
      'answer-question',
      tomorrow,
    ).state
    expect(claimCrate(fresh, 0, tomorrow)?.claimed).toEqual([0])
  })

  it('settling removes only the matching pending claim', () => {
    let s = withDone(4)
    s = claimCrate(s, 0, FRI)!
    s = claimCrate(s, 1, FRI)!
    const settled = settleClaim(s, { day: '2026-12-18', tier: 0 })
    expect(settled.pending).toEqual([{ day: '2026-12-18', tier: 1, done: 4 }])
    expect(settled.claimed).toEqual([0, 1]) // still opened: it must not be claimable again
  })
})

describe('season', () => {
  it('counts a stop for each day with a finished quest, inside the season only', () => {
    let s = completeQuest(emptyState(FRI), 'read-luke-2', FRI).state
    s = completeQuest(s, 'answer-question', FRI).state // same day: still one stop
    expect(s.seasonDays).toEqual(['2026-12-18'])
    const before = new Date(2026, 11, 1)
    expect(completeQuest(emptyState(before), 'read-luke-2', before).state.seasonDays).toEqual([])
  })

  it('reports the stop, the fill and the time left', () => {
    const s: QuestState = { ...emptyState(FRI), seasonDays: ['1', '2', '3', '4', '5', '6'] }
    const now = new Date(SEASON.ends.getTime() - (9 * 1440 + 21 * 60) * 60_000)
    expect(seasonProgress(s, now)).toEqual({
      stop: 6,
      fraction: 6 / 14,
      daysLeft: 9,
      hoursLeft: 21,
    })
    expect(seasonProgress(emptyState(FRI), FRI).stop).toBe(1)
    expect(seasonProgress({ ...s, seasonDays: Array.from({ length: 30 }, String) }, now).stop).toBe(
      SEASON.stops,
    )
  })

  it('starts a new season clean', () => {
    const old: QuestState = {
      ...emptyState(FRI),
      season: 'last-season',
      seasonDays: ['x'],
    }
    const next = rollover(old, FRI)
    expect(next.seasonDays).toEqual([])
  })
})

describe('parseState', () => {
  it.each([null, '', 'not json', '{"done": 5}', '[]'])(
    'falls back to a fresh day for %j',
    (raw) => {
      expect(parseState(raw, FRI).done).toEqual([])
      expect(parseState(raw, FRI).day).toBe('2026-12-18')
    },
  )

  it('drops unknown quest ids and bad tiers, and keeps pending claims', () => {
    const saved = JSON.stringify({
      ...emptyState(FRI),
      done: ['read-luke-2', 'bogus'],
      claimed: [0, 7, 'x'],
      pending: [{ day: '2026-12-18', tier: 0, done: 2 }, { tier: 9 }],
    })
    const s = parseState(saved, FRI)
    expect(s.done).toEqual(['read-luke-2'])
    expect(s.claimed).toEqual([0])
    expect(s.pending).toEqual([{ day: '2026-12-18', tier: 0, done: 2 }])
  })

  it('applies the resets to an old save', () => {
    const old = JSON.stringify({ ...withDone(3), day: '2026-12-10' })
    expect(parseState(old, FRI).done).toEqual([])
  })
})
