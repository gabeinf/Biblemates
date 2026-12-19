import { supabase } from '../lib/supabase'

/**
 * Opens one quest crate on the server (SQL `claim_quest_crate`). Idempotent: resolves to the seeds paid, or 0
 * when that crate was already paid. `day` is the user's local day (YYYY-MM-DD).
 */
export async function claimQuestCrate(day: string, tier: number, done: number): Promise<number> {
  const { data, error } = await supabase.rpc('claim_quest_crate', { p_day: day, p_tier: tier, p_done: done })
  if (error) throw new Error(error.message)
  return data ?? 0
}

/** Server refusals that retrying can never fix (a claim older than a day, a bad tier). The device drops those. */
export const isPermanentClaimError = (e: unknown) =>
  e instanceof Error && /bad day|bad tier|crate not ready|not allowed/.test(e.message)
