import { supabase } from '../lib/supabase'
import { parseLook, type SheepLook } from '../lib/sheepLook'

/** The signed-in player's saved look, or null when they never saved one. */
export async function fetchMyLook(userId: string): Promise<SheepLook | null> {
  const { data, error } = await supabase.from('profiles').select('sheep_look').eq('id', userId).maybeSingle()
  if (error) throw new Error(error.message)
  return data?.sheep_look ? parseLook(data.sheep_look) : null
}

export async function saveMyLook(userId: string, look: SheepLook): Promise<void> {
  const { error } = await supabase.from('profiles').update({ sheep_look: look }).eq('id', userId)
  if (error) throw new Error(error.message)
}

/** Looks of other players (circle members; RLS lets members read each other). */
export async function fetchLooks(userIds: string[]): Promise<Record<string, SheepLook>> {
  if (!userIds.length) return {}
  const { data, error } = await supabase.from('profiles').select('id, sheep_look').in('id', userIds)
  if (error) throw new Error(error.message)
  return Object.fromEntries(
    (data ?? []).filter((p) => p.sheep_look).map((p) => [p.id as string, parseLook(p.sheep_look)]),
  )
}
