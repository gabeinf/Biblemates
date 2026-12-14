import { describe, expect, it } from '@jest/globals'
import { bestStreak, currentStreak, freezeAvailable, monthGrid, nextMilestone } from './streak'

const at = (day: string) => `${day}T12:00:00`

describe('currentStreak', () => {
  it('is 0 with no completions', () => {
    expect(currentStreak([], '2026-11-20')).toBe(0)
  })
  it('counts consecutive days ending today', () => {
    expect(currentStreak([at('2026-11-18'), at('2026-11-19'), at('2026-11-20')], '2026-11-20')).toBe(3)
  })
  it('stays alive until the day ends: yesterday still counts', () => {
    expect(currentStreak([at('2026-11-18'), at('2026-11-19')], '2026-11-20')).toBe(2)
  })
  it('breaks on a gap and ignores duplicates', () => {
    expect(currentStreak([at('2026-11-20'), at('2026-11-20'), at('2026-11-18')], '2026-11-20')).toBe(1)
    expect(currentStreak([at('2026-11-17')], '2026-11-20')).toBe(0)
  })
  it('crosses a month boundary', () => {
    expect(currentStreak([at('2026-10-31'), at('2026-11-01')], '2026-11-01')).toBe(2)
  })
})

describe('streak freeze', () => {
  it('bridges one missed day without counting it', () => {
    const run = [at('2026-11-16'), at('2026-11-17'), at('2026-11-19')]
    expect(currentStreak(run, '2026-11-19')).toBe(1)
    expect(currentStreak(run, '2026-11-19', ['2026-11-18'])).toBe(3)
  })
  it('keeps a streak alive when yesterday is frozen and today is not read yet', () => {
    expect(currentStreak([at('2026-11-16'), at('2026-11-17')], '2026-11-19', ['2026-11-18'])).toBe(2)
  })
  it('does not bridge a second missed day', () => {
    expect(currentStreak([at('2026-11-15')], '2026-11-19', ['2026-11-18'])).toBe(0)
  })
  it('is available once per rolling week', () => {
    expect(freezeAvailable([], '2026-11-19')).toBe(true)
    expect(freezeAvailable(['2026-11-18'], '2026-11-19')).toBe(false)
    expect(freezeAvailable(['2026-11-13'], '2026-11-19')).toBe(false)
    expect(freezeAvailable(['2026-11-12'], '2026-11-19')).toBe(true)
  })
})

describe('streak history', () => {
  it('finds the next milestone', () => {
    expect(nextMilestone(0)).toBe(3)
    expect(nextMilestone(7)).toBe(14)
    expect(nextMilestone(365)).toBe(730)
  })
  it('finds the best run, bridging frozen days and crossing months', () => {
    expect(bestStreak([])).toBe(0)
    expect(bestStreak([at('2026-10-30'), at('2026-10-31'), at('2026-11-01'), at('2026-11-05')])).toBe(3)
    expect(bestStreak([at('2026-11-16'), at('2026-11-17'), at('2026-11-19')], ['2026-11-18'])).toBe(3)
    expect(bestStreak([at('2026-11-16'), at('2026-11-19')], ['2026-11-18'])).toBe(1)
  })
})

describe('monthGrid', () => {
  it('pads to whole Sunday-first weeks and marks done, frozen and future days', () => {
    // November 2026 starts on a Sunday and has 30 days: 5 weeks, 5 trailing blanks.
    const weeks = monthGrid(2026, 10, [at('2026-11-17')], ['2026-11-18'], '2026-11-19')
    expect(weeks).toHaveLength(5)
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    const flat = weeks.flat()
    expect(flat[0]?.iso).toBe('2026-11-01')
    expect(flat.slice(-5)).toEqual([null, null, null, null, null])
    const by = (iso: string) => flat.find((c) => c?.iso === iso)
    expect(by('2026-11-17')?.state).toBe('done')
    expect(by('2026-11-18')?.state).toBe('frozen')
    expect(by('2026-11-19')).toMatchObject({ state: 'none', future: false })
    expect(by('2026-11-20')?.future).toBe(true)
  })
  it('handles leap February and leading blanks', () => {
    const flat = monthGrid(2028, 1, [], [], '2028-02-10').flat()
    expect(flat.filter(Boolean)).toHaveLength(29)
    expect(flat[0]).toBeNull() // 2028-02-01 is a Tuesday
    expect(flat.indexOf(flat.find((c) => c?.day === 1) ?? null)).toBe(2)
  })
})
