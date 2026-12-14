import { describe, expect, it } from '@jest/globals'
import { currentStreak, freezeAvailable } from './streak'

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
