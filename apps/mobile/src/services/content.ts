import { DAYS_AHEAD, type ContentRows } from '../lib/content'
import { dayKey, weekKey } from '../lib/quests'
import { supabase } from '../lib/supabase'
import { isMissing } from './rewards'

/**
 * The quests that are published for today and the next days, and for this week (docs/content.md). RLS leaves out drafts and
 * anything further ahead. A server without the tables has nothing scheduled.
 */
export async function fetchContent(now = new Date()): Promise<ContentRows> {
  const last = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + DAYS_AHEAD))
  const [daily, weekly] = await Promise.all([
    supabase
      .from('content_daily')
      .select('day, quests, passage, script')
      .gte('day', dayKey(now))
      .lte('day', last),
    supabase
      .from('content_weekly')
      .select('week, quests')
      .gte('week', weekKey(now))
      .lte('week', last),
  ])
  for (const { error } of [daily, weekly])
    if (error && !isMissing(error)) throw new Error(error.message)
  return { daily: daily.data ?? [], weekly: weekly.data ?? [] }
}
