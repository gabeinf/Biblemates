import { describe, expect, it } from '@jest/globals'
import {
  FREEZE_COST,
  MAX_BANKED_FREEZES,
  SEED_REASON_LABEL,
  SEEDS_PER_DAY,
  freezeBlockedReason,
  groupSeedsByDay,
  SEEDS_PER_REFLECTION,
  startOfTodayIso,
  sumSeeds,
} from './seeds'

// Jest runs from apps/mobile; the mobile tsconfig has no node types, so use require.
const migration = (name: string): string =>
  require('fs').readFileSync(`../../supabase/migrations/${name}`, 'utf8')

describe('seeds', () => {
  it('explains why a freeze cannot be bought, cap first', () => {
    expect(freezeBlockedReason(FREEZE_COST, 0)).toBeNull()
    expect(freezeBlockedReason(FREEZE_COST + 100, 1)).toBeNull()
    expect(freezeBlockedReason(FREEZE_COST - 1, 0)).toBe('You need 1 more seed.')
    expect(freezeBlockedReason(0, MAX_BANKED_FREEZES - 2)).toBe('You need 50 more seeds.')
    expect(freezeBlockedReason(1000, MAX_BANKED_FREEZES)).toMatch(/already hold 2/)
    expect(freezeBlockedReason(0, MAX_BANKED_FREEZES)).toMatch(/already hold 2/)
  })

  it('uses the agreed defaults', () => {
    expect(SEEDS_PER_DAY).toBe(10)
    expect(SEEDS_PER_REFLECTION).toBe(5)
  })

  it('sums ledger rows, 0 when empty', () => {
    expect(sumSeeds([])).toBe(0)
    expect(sumSeeds([{ amount: 10 }, { amount: 5 }])).toBe(15)
  })

  it('starts today at local midnight', () => {
    const d = new Date(startOfTodayIso(new Date(2026, 10, 28, 15, 30)))
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([
      2026, 10, 28, 0, 0,
    ])
  })

  it('keeps earn amounts in sync with the SQL triggers', () => {
    const sql = migration('20261128000000_seeds.sql')
    expect(sql).toContain(`values (new.user_id, ${SEEDS_PER_DAY}, 'day'`)
    expect(sql).toContain(`values (new.user_id, ${SEEDS_PER_REFLECTION}, 'reflection'`)
  })

  it('keeps the freeze price and bank cap in sync with redeem()', () => {
    const sql = migration('20261213050000_seed_spend.sql')
    expect(sql).toContain(`price := ${FREEZE_COST}`)
    expect(sql).toContain(`banked between 0 and ${MAX_BANKED_FREEZES}`)
    expect(sql).toContain(`banked < ${MAX_BANKED_FREEZES}`)
  })
})

describe('seed ledger labels', () => {
  it('names every ledger reason, including Today goals', () => {
    expect(SEED_REASON_LABEL.goal).toBe('Finished a daily goal')
    for (const r of ['day', 'reflection', 'spend', 'quest'] as const) expect(SEED_REASON_LABEL[r]).toBeTruthy()
  })
})

describe('groupSeedsByDay', () => {
  const row = (amount: number, d: number, h: number) => ({
    amount,
    reason: amount < 0 ? ('spend' as const) : ('day' as const),
    ref: `${d}-${h}`,
    created_at: new Date(2026, 11, d, h).toISOString(),
  })

  it('groups by local day, newest first, with a net total', () => {
    const days = groupSeedsByDay([row(10, 9, 8), row(5, 10, 8), row(-50, 10, 20), row(10, 10, 12)])
    expect(days.map((d) => [d.day, d.total])).toEqual([
      ['2026-12-10', -35],
      ['2026-12-09', 10],
    ])
    expect(days[0].entries.map((e) => e.amount)).toEqual([-50, 10, 5])
  })

  it('returns nothing for an empty ledger', () => {
    expect(groupSeedsByDay([])).toEqual([])
  })
})

