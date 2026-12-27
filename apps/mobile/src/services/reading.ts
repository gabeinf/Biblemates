import { supabase } from '../lib/supabase'
import { dayKey } from '../lib/quests'
import { emptyBase, verseKey, type Base, type Op } from '../lib/reading-state'

/** Starts a plan on the server (SQL `start_reading_plan`). Idempotent. */
export async function startReadingPlanRpc(plan: string, day: string): Promise<void> {
  const { error } = await supabase.rpc('start_reading_plan', { p_plan: plan, p_day: day })
  if (error) throw new Error(error.message)
}

/**
 * Records a finished reading (SQL `complete_reading`). Idempotent: resolves to the seeds paid, or 0 when that chapter
 * was already paid for that day. `day` is the user's local day (YYYY-MM-DD).
 */
export async function completeReadingRpc(
  day: string,
  book: string,
  chapter: number,
  plan?: string,
  planDay?: number,
): Promise<number> {
  const { data, error } = await supabase.rpc('complete_reading', {
    p_day: day,
    p_book: book,
    p_chapter: chapter,
    ...(plan ? { p_plan: plan, p_plan_day: planDay } : {}),
  })
  if (error) throw new Error(error.message)
  return data ?? 0
}

/** Highlights live in the existing `highlights` table; clearing one deletes the row. RLS scopes both to the signed-in user. */
async function saveHighlight(
  book: string,
  chapter: number,
  verse: number,
  color: string | null,
  at?: number,
) {
  const { error } = color
    ? await supabase.from('highlights').upsert({
        book_id: book,
        chapter,
        verse,
        color,
        ...(at ? { created_at: new Date(at).toISOString() } : {}),
      })
    : await supabase.from('highlights').delete().match({ book_id: book, chapter, verse })
  if (error) throw new Error(error.message)
}

async function saveNote(
  book: string,
  chapter: number,
  verse: number,
  body: string,
  at = Date.now(),
) {
  const { error } = body
    ? await supabase
        .from('verse_notes')
        .upsert({ book_id: book, chapter, verse, body, updated_at: new Date(at).toISOString() })
    : await supabase.from('verse_notes').delete().match({ book_id: book, chapter, verse })
  if (error) throw new Error(error.message)
}

/** Sends one outbox op. */
export async function sendOp(op: Op): Promise<void> {
  if (op.t === 'start') return startReadingPlanRpc(op.plan, op.day)
  if (op.t === 'read') {
    await completeReadingRpc(op.day, op.book, op.chapter, op.plan, op.planDay)
    return
  }
  if (op.t === 'hl') return saveHighlight(op.book, op.chapter, op.verse, op.color, op.at)
  return saveNote(op.book, op.chapter, op.verse, op.body, op.at)
}

const LOG_DAYS = 14
/** A table or column this server does not have yet (not migrated): nothing is in it. */
const absent = (e: { code?: string }) => /^(42P01|42703|PGRST204|PGRST205)$/.test(e.code ?? '')

/** Everything the Study tab shows, as the server has it. RLS scopes every read to the signed-in user. */
export async function fetchReadingServer(now = new Date()): Promise<Base> {
  const since = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - LOG_DAYS))
  const [plans, log, count, hl, notes] = await Promise.all([
    supabase.from('reading_plan_progress').select('plan_id, started_on, active, completed_days'),
    supabase
      .from('reading_log')
      .select('day, book_id, chapter, plan_id, plan_day')
      .gte('day', since),
    supabase.from('reading_log').select('*', { count: 'exact', head: true }),
    supabase.from('highlights').select('book_id, chapter, verse, color, created_at').limit(5000),
    supabase.from('verse_notes').select('book_id, chapter, verse, body, updated_at').limit(5000),
  ])
  const noLog = !!log.error && absent(log.error) // a HEAD answer has no body, so `count` cannot say why it failed
  const error = [plans, log, noLog ? log : count, hl, notes]
    .map((r) => r.error)
    .find((e) => e && !absent(e))
  if (error) throw new Error(error.message)
  const base = emptyBase()
  for (const p of plans.data ?? [])
    base.plans[p.plan_id] = {
      active: p.active,
      startedOn: p.started_on,
      completed: p.completed_days ?? [],
    }
  base.log = (log.data ?? []).map((r) => ({
    day: r.day,
    book: r.book_id,
    chapter: r.chapter,
    plan: r.plan_id ?? undefined,
    planDay: r.plan_day ?? undefined,
  }))
  base.chapters = count.count ?? 0
  for (const h of hl.data ?? []) {
    const k = verseKey(h.book_id, h.chapter, h.verse)
    base.highlights[k] = h.color
    base.hlAt[k] = Date.parse(h.created_at) || 0
  }
  for (const n of notes.data ?? []) {
    const k = verseKey(n.book_id, n.chapter, n.verse)
    base.notes[k] = n.body
    base.noteAt[k] = Date.parse(n.updated_at) || 0
  }
  return base
}

/**
 * Server refusals that retrying can never fix (a bad plan, a day out of range). The device drops those ops.
 * Anything else (offline, a 5xx, a server that has not been migrated yet) is kept and retried.
 */
export const isPermanentReadingError = (e: unknown) =>
  e instanceof Error &&
  /bad plan|bad day|bad chapter|not allowed|check constraint|violates (check|not-null)|invalid input syntax|out of range/.test(
    e.message,
  )
