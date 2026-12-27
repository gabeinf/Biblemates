import { DAYS_AHEAD, type ContentRows } from '../lib/content'
import { dayKey, weekKey } from '../lib/quests'
import { supabase } from '../lib/supabase'
import { isMissing } from './rewards'

/**
 * The quests and goals that are published for today and the next days (yesterday's may count today too), and the quests of this
 * week (docs/content.md). RLS leaves out drafts and
 * anything further ahead. A server without the tables has nothing scheduled.
 */
export async function fetchContent(now = new Date()): Promise<ContentRows> {
  const day = (n: number) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n))
  const last = day(DAYS_AHEAD)
  const [daily, weekly] = await Promise.all([
    supabase
      .from('content_daily')
      .select('day, quests, passage, scripts, goals')
      .gte('day', day(-1))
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

/** The reading plans a player is offered or has begun, in their order (lib/plans.ts). Null: a server without the table. */
export async function fetchPlans(): Promise<unknown[] | null> {
  const { data, error } = await supabase
    .from('reading_plans')
    .select(
      'id, title, icon, minutes, blurb, days:reading_plan_days(day_number, book_id, chapter, verse_start, verse_end)',
    )
    .order('position')
    .order('title')
  if (error && !isMissing(error)) throw new Error(error.message)
  return data
}
