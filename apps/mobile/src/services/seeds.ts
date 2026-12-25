import { supabase } from '../lib/supabase'
import { sumSeeds, startOfTodayIso, type SeedEntry } from '../lib/seeds'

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

/** Newest 200 ledger rows; RLS limits them to the signed-in user. */
export async function getSeedHistory(): Promise<SeedEntry[]> {
  const { data, error } = await supabase
    .from('seed_ledger')
    .select('amount, reason, ref, created_at')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  return (data ?? []) as SeedEntry[]
}
