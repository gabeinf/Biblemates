import { supabase } from '../lib/supabase'
import type { GoalKey } from '../lib/today-goals'

/**
 * Finishes one goal on the server (SQL `complete_daily_goal`). Idempotent: resolves to the seeds paid, or 0 when
 * that goal was already finished for that day. `day` is the user's local day (YYYY-MM-DD).
 */
export async function completeDailyGoal(day: string, goal: GoalKey): Promise<number> {
  const { data, error } = await supabase.rpc('complete_daily_goal', { p_day: day, p_goal: goal })
  if (error) throw new Error(error.message)
  return data ?? 0
}

/** Saves the heart weather for a day (SQL `set_heart_weather`). Last write wins. */
export async function saveHeartWeather(day: string, weather: number): Promise<void> {
  const { error } = await supabase.rpc('set_heart_weather', { p_day: day, p_weather: weather })
  if (error) throw new Error(error.message)
}

/** What the server has for one day: done goals and the weather. RLS scopes both reads to the signed-in user. */
export async function fetchTodayServer(day: string) {
  const [goals, weather] = await Promise.all([
    supabase.from('daily_goal_completions').select('goal_key').eq('day', day),
    supabase.from('daily_heart_weather').select('weather').eq('day', day).maybeSingle(),
  ])
  if (goals.error) throw new Error(goals.error.message)
  if (weather.error) throw new Error(weather.error.message)
  return { day, done: (goals.data ?? []).map((r) => r.goal_key as string), weather: weather.data?.weather ?? null }
}

/**
 * Server refusals that retrying can never fix (a bad goal, a day out of range). The device rolls those back.
 * Anything else (offline, a 5xx, a server that has not been migrated yet) is kept and retried.
 */
export const isPermanentGoalError = (e: unknown) =>
  e instanceof Error && /bad goal|bad day|bad weather|not allowed/.test(e.message)
