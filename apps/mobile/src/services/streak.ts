import { supabase } from '../lib/supabase'

/** Server streak (SQL `current_streak`, in the user's stored timezone). Defaults to the signed-in user. */
export async function getStreak(): Promise<number> {
  const { data, error } = await supabase.rpc('current_streak')
  if (error) throw new Error(error.message)
  return data ?? 0
}
