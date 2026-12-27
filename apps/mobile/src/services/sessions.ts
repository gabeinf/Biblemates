import { supabase } from '../lib/supabase'
import type { Ctx, SessionId } from '../lib/session-scripts'

export type CompleteResult = { inserted: boolean; seeds: number }

/**
 * Finishes one session on the server (SQL `complete_guided_session`). Idempotent per user, session and local day:
 * a repeat (double tap, retry, second device) pays nothing and returns `inserted: false`. `day` is the user's local
 * day (YYYY-MM-DD). The server gives the mixed seed, credits the streak and, for a prayer, posts it to the Circle.
 */
export async function completeGuidedSession(
  day: string,
  id: SessionId,
  ctx: Ctx,
): Promise<CompleteResult> {
  const { data, error } = await supabase.rpc('complete_guided_session', {
    p_day: day,
    p_session: id,
    p_ctx: ctx,
  })
  if (error) throw new Error(error.message)
  const r = (data ?? {}) as Partial<CompleteResult>
  return { inserted: r.inserted === true, seeds: r.seeds ?? 0 }
}

/** Saves where the user left a session (SQL `save_session_progress`). Last write wins. */
export async function saveSessionProgress(
  day: string,
  id: SessionId,
  step: number,
  ctx: Ctx,
): Promise<void> {
  const { error } = await supabase.rpc('save_session_progress', {
    p_day: day,
    p_session: id,
    p_step: step,
    p_ctx: ctx,
  })
  if (error) throw new Error(error.message)
}

/** What the server has for one day: finished sessions and Resume points. RLS scopes both reads to the signed-in user. */
export async function fetchSessionsServer(day: string) {
  const [done, progress] = await Promise.all([
    supabase.from('guided_session_completions').select('session_id').eq('day', day),
    supabase.from('guided_session_progress').select('session_id, step, ctx').eq('day', day),
  ])
  if (done.error) throw new Error(done.error.message)
  if (progress.error) throw new Error(progress.error.message)
  return {
    day,
    done: (done.data ?? []).map((r) => r.session_id as string),
    progress: (progress.data ?? []).map((r) => ({
      id: r.session_id as string,
      step: r.step as number,
      ctx: (r.ctx ?? {}) as Ctx,
    })),
  }
}

/**
 * Server refusals that retrying can never fix (an unknown session, a day out of range). The device rolls those back.
 * Anything else (offline, a 5xx, a server that has not been migrated yet) is kept and retried.
 */
export const isPermanentSessionError = (e: unknown) =>
  e instanceof Error && /bad session|bad day|bad step|not allowed/.test(e.message)
