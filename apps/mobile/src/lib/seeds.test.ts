import { describe, expect, it } from '@jest/globals'
import {
  FREEZE_COST,
  MAX_BANKED_FREEZES,
  SEEDS_PER_DAY,
  SEEDS_PER_REFLECTION,
  startOfTodayIso,
  sumSeeds,
} from './seeds'

// Jest runs from apps/mobile; the mobile tsconfig has no node types, so use require.
const migration = (name: string): string =>
  require('fs').readFileSync(`../../supabase/migrations/${name}`, 'utf8')

describe('seeds', () => {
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
