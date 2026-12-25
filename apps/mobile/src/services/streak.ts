import { supabase } from '../lib/supabase'
import type { Seen, SharedStreak } from '../lib/shared-streak'
import { isMissing } from './rewards'

/**
 * The shared streak (SQL `streak_open`), telling the server which moments this phone has shown. Null: the server does not have
 * it yet, and the personal streak below stays.
 */
export async function openStreak(seen: Seen): Promise<SharedStreak | null> {
  const { data, error } = await supabase.rpc('streak_open', { p_seen: seen })
  if (isMissing(error)) return null
  if (error) throw new Error(error.message)
  if (typeof data?.n !== 'number' || !Array.isArray(data.people))
    throw new Error('bad streak_open answer')
  return data as SharedStreak
}

/** Mends a missed day with a gifted repair (SQL `repair_streak`). Safe to repeat. Coins: hooks/use-pasture.ts `payRepair`. */
export async function giftRepair(day: string): Promise<void> {
  const { error } = await supabase.rpc('repair_streak', { p_day: day })
  if (error) throw new Error(error.message)
}

// ---------------------------------------------------------------- before the shared streak

/** The personal streak (SQL `current_streak`, in the user's stored timezone). */
export async function getStreak(): Promise<number> {
  const { data, error } = await supabase.rpc('current_streak')
  if (error) throw new Error(error.message)
  return data ?? 0
}

/** All my completion timestamps and my freeze days (YYYY-MM-DD). */
export async function getStreakHistory(
  userId: string,
): Promise<{ completedAt: string[]; frozen: string[] }> {
  const [done, frozen, read, sessions] = await Promise.all([
    supabase.from('day_completions').select('completed_at').eq('user_id', userId),
    supabase.from('streak_freezes').select('frozen_on').eq('user_id', userId),
    supabase.from('reading_log').select('day').eq('user_id', userId),
    supabase.from('guided_session_completions').select('day').eq('user_id', userId),
  ])
  const error = done.error ?? frozen.error
  if (error) throw new Error(error.message)
  // Reading days only add to the streak: a server without the reading log yet (not migrated) still shows the rest.
  // A finished guided session counts the same way (SQL current_streak does too).
  const readDays = [
    ...(read.error ? [] : (read.data ?? [])),
    ...(sessions.error ? [] : (sessions.data ?? [])),
  ]
  return {
    // A reading day counts like a finished study day (SQL current_streak does the same); noon keeps the local day stable.
    completedAt: [
      ...(done.data ?? []).map((r) => r.completed_at as string),
      ...[...new Set(readDays.map((r) => r.day as string))].map((d) => `${d}T12:00:00`),
    ],
    frozen: (frozen.data ?? []).map((r) => r.frozen_on as string),
  }
}
