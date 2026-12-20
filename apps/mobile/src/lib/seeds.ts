export const SEEDS_PER_DAY = 10
export const SEEDS_PER_REFLECTION = 5

export const FREEZE_COST = 50
export const MAX_BANKED_FREEZES = 2

/** Why the freeze can't be bought right now, or null when it can. */
export function freezeBlockedReason(balance: number, banked: number): string | null {
  if (banked >= MAX_BANKED_FREEZES) return `You already hold ${MAX_BANKED_FREEZES} freezes, the most you can bank.`
  if (balance < FREEZE_COST) {
    const n = FREEZE_COST - balance
    return `You need ${n} more seed${n === 1 ? '' : 's'}.`
  }
  return null
}

export type SeedRow = { amount: number }

export const sumSeeds = (rows: SeedRow[]) => rows.reduce((n, r) => n + r.amount, 0)

/** Local midnight as an ISO timestamp: the lower bound for "earned today". */
export const startOfTodayIso = (now = new Date()) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()

export type SeedEntry = { amount: number; reason: 'day' | 'reflection' | 'spend' | 'quest' | 'goal' | 'session'; ref: string; created_at: string }
export type SeedDay = { day: string; total: number; entries: SeedEntry[] }

export const SEED_REASON_LABEL: Record<SeedEntry['reason'], string> = {
  day: 'Finished the day',
  reflection: 'Shared a reflection',
  spend: 'Bought a streak freeze',
  quest: 'Opened a quest crate',
  goal: 'Finished a daily goal',
  session: 'Finished a quest',
}

const localDay = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Groups ledger rows by local calendar day, newest day first (and newest row first within a day). */
export function groupSeedsByDay(rows: SeedEntry[]): SeedDay[] {
  const days = new Map<string, SeedDay>()
  for (const r of [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const day = localDay(r.created_at)
    const g = days.get(day) ?? { day, total: 0, entries: [] }
    g.total += r.amount
    g.entries.push(r)
    days.set(day, g)
  }
  return [...days.values()]
}
