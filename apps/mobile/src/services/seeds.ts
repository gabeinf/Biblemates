import { supabase } from '../lib/supabase'
import { sumSeeds, startOfTodayIso } from '../lib/seeds'

/** RLS limits the ledger to the signed-in user's own rows. */
async function seedRows(since?: string) {
  let q = supabase.from('seed_ledger').select('amount')
  if (since) q = q.gte('created_at', since)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return data ?? []
}

export const getSeedBalance = async () => sumSeeds(await seedRows())

export const getSeedsEarnedToday = async () => sumSeeds(await seedRows(startOfTodayIso()))

/** Buys a streak freeze (SQL `redeem`): checks the balance atomically. Resolves to the new balance. */
export async function buyStreakFreeze(): Promise<number> {
  const { data, error } = await supabase.rpc('redeem', { p_item: 'streak_freeze' })
  if (error) throw new Error(error.message)
  return data ?? 0
}

/** Freezes bought and not yet used (0–2). */
export async function getBankedFreezes(): Promise<number> {
  const { data, error } = await supabase.from('streak_freeze_bank').select('banked').maybeSingle()
  if (error) throw new Error(error.message)
  return data?.banked ?? 0
}
