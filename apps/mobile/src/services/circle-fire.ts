import { supabase } from '../lib/supabase'
import type { CircleTonight } from '../lib/circle-fire'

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

/** Server refusals that retrying can never fix (not a member, a bad day, a member who already lit). */
export const isPermanentCircleError = (e: unknown) =>
  e instanceof Error && /bad day|not allowed|already lit/.test(e.message)
