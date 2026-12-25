import { supabase } from '../lib/supabase'
import type { CircleTonight } from '../lib/circle-fire'
import type { Board, WallPost } from '../lib/circle-wall'

/** All Circle-tab reads and writes are server functions (supabase/migrations/..._circle_fire.sql); `day` is the local YYYY-MM-DD. */
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

export async function getCircleTonight(day: string): Promise<CircleTonight> {
  const t = await rpc<CircleTonight>('circle_tonight', { p_day: day })
  if (!t || !Array.isArray(t.members)) throw new Error('bad circle_tonight answer')
  return t
}

export type WriteResult = { inserted: boolean }

export const lightCircleFire = (day: string) =>
  rpc<WriteResult>('light_circle_fire', { p_day: day })
export const bleatCircleMember = (to: string, day: string) =>
  rpc<WriteResult>('bleat_circle_member', { p_to: to, p_day: day })
export const prayForRequest = (requestId: string) =>
  rpc<WriteResult>('pray_for_request', { p_request: requestId })
export const cheerPraise = (requestId: string) =>
  rpc<WriteResult>('cheer_praise', { p_request: requestId })

/** The wall, or null on a server that does not have it yet (migration not applied): the tab then keeps its two cards. */
export async function getCircleWall(): Promise<WallPost[] | null> {
  const { data, error } = await supabase.rpc('circle_wall')
  if (error) {
    if (['PGRST202', 'PGRST204', '42703', '42883'].includes(error.code)) return null
    throw new Error(error.message)
  }
  if (!Array.isArray(data)) throw new Error('bad circle_wall answer')
  return data as WallPost[]
}

export const postCirclePrayer = (id: string, kind: Board, body: string) =>
  rpc<WriteResult>('post_circle_prayer', { p_id: id, p_kind: kind, p_body: body })
export const deleteCirclePost = (id: string) => rpc<unknown>('delete_circle_post', { p_post: id })
export const answerCirclePost = (id: string) => rpc<unknown>('answer_circle_post', { p_post: id })
export const reportCirclePost = (id: string) => rpc<unknown>('report_circle_post', { p_post: id })

/** Server refusals that retrying can never fix (not a member, a bad day, a member who already lit). */
export const isPermanentCircleError = (e: unknown) =>
  e instanceof Error && /bad day|not allowed|already lit/.test(e.message)
