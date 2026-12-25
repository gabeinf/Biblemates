import { supabase } from '../lib/supabase'
import type { SeasonState } from '../lib/season'
import { isMissing } from './rewards'

/**
 * The running season, my walk and the shared total (SQL `season_open`). It also gives what needs no tap: reached levels of
 * the shared goal, and what was left on the road of a season that ended. Null: the server has no seasons yet.
 */
export async function fetchSeason(): Promise<SeasonState | null> {
  const { data, error } = await supabase.rpc('season_open')
  if (isMissing(error)) return null
  if (error) throw new Error(error.message)
  return data as SeasonState
}

/** Collects one reached stop (SQL `season_collect`). Safe to repeat: it gives once. */
export async function collectStop(season: string, stop: number): Promise<SeasonState> {
  const { data, error } = await supabase.rpc('season_collect', { p_season: season, p_stop: stop })
  if (error) throw new Error(error.message)
  return data as SeasonState
}
