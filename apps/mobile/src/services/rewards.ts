import { supabase } from '../lib/supabase'
import type { Bag, GiftRow } from '../lib/rewards'

/** What PostgREST and Postgres say when the migration has not been applied yet: no such function, column or table. */
const MISSING = /^(PGRST202|PGRST204|PGRST205|42P01|42703|42883)$/
export const isMissing = (e: { code?: string } | null) => !!e && MISSING.test(e.code ?? '')

/**
 * Claims what the weekly quests earned (SQL `claim_weekly_quests`, once per quest and week, counted by the server), then
 * reads what is in the bag at the pasture, collected or waiting. Null: the server does not give gifts yet.
 */
export async function fetchBag(): Promise<Bag | null> {
  const weekly = await supabase.rpc('claim_weekly_quests')
  if (isMissing(weekly.error)) return null
  if (weekly.error) throw new Error(weekly.error.message)
  const [farm, waiting] = await Promise.all([
    supabase
      .from('pasture_farms')
      .select('day, farm_day, chapter, mixed:state->seeds->mixed')
      .maybeSingle(),
    supabase.from('pasture_gifts').select('contents').is('claimed_at', null),
  ])
  if (farm.error) throw new Error(farm.error.message)
  if (waiting.error) throw new Error(waiting.error.message)
  const f = farm.data as {
    day: number
    farm_day: number
    chapter: number
    mixed: number | null
  } | null
  return {
    mixed: (f?.mixed ?? 0) + mixedIn((waiting.data ?? []) as Pick<GiftRow, 'contents'>[]),
    farm: f && { day: f.day, fd: f.farm_day, ch: f.chapter },
    week: weekly.data as Bag['week'],
  }
}

const mixedIn = (rows: Pick<GiftRow, 'contents'>[]) =>
  rows.reduce((n, r) => n + (r.contents.mixed ?? 0), 0)

/** Does the server give gifts? For the screens before sign-up. Throws when it cannot be reached. */
export async function hasGifts(): Promise<boolean> {
  const { error } = await supabase.from('pasture_gifts').select('ref').limit(1)
  if (error && !isMissing(error)) throw new Error(error.message)
  return !error
}

/** The newest 100 gifts. RLS limits them to the signed-in player. Null: the server does not give gifts yet. */
export async function getGifts(): Promise<GiftRow[] | null> {
  const { data, error } = await supabase
    .from('pasture_gifts')
    .select('ref, source, contents, created_at, claimed_at')
    .order('created_at', { ascending: false })
    .limit(100)
  if (isMissing(error)) return null
  if (error) throw new Error(error.message)
  return (data ?? []) as GiftRow[]
}

/** Mixed seeds given since local midnight. */
export async function getMixedToday(): Promise<number> {
  const midnight = new Date()
  midnight.setHours(0, 0, 0, 0)
  const { data, error } = await supabase
    .from('pasture_gifts')
    .select('contents')
    .gte('created_at', midnight.toISOString())
  if (error) throw new Error(error.message)
  return mixedIn((data ?? []) as Pick<GiftRow, 'contents'>[])
}

/** Sends time spent reading (SQL `reading_tick`). `spans`: [from, to] in seconds before now. Answers how many seeds it gave. */
export async function sendReading(day: string, spans: [number, number][]): Promise<number> {
  const { data, error } = await supabase.rpc('reading_tick', { p_day: day, p_spans: spans })
  if (error) throw new Error(error.message)
  return (data as { gave: number }).gave
}
