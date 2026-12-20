import { supabase } from '../lib/supabase'

/** Server streak (SQL `current_streak`, in the user's stored timezone). Defaults to the signed-in user. */
export async function getStreak(): Promise<number> {
  const { data, error } = await supabase.rpc('current_streak')
  if (error) throw new Error(error.message)
  return data ?? 0
}

/** Spends this week's free freeze on yesterday (SQL `use_streak_freeze`). False when it isn't allowed right now. */
export async function useStreakFreeze(): Promise<boolean> {
  const { data, error } = await supabase.rpc('use_streak_freeze')
  if (error) throw new Error(error.message)
  return data === true
}

/** Everything the streak screen draws: all my completion timestamps and my freeze days (YYYY-MM-DD). */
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
