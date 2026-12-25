import type { Clothes, Gift, PastureEvent } from '@biblemates/pasture'
import { supabase } from '../lib/supabase'

/** What both pasture functions answer (SQL `pasture_view`). `now` is epoch ms, `offset` the home zone's seconds from UTC. */
export type PastureServer = {
  ok: boolean
  rev: number
  state: (Record<string, unknown> & { sid?: string }) | null
  now: number
  offset: number
  goals: number
  /** Waiting gifts, oldest first, and the streak freezes held. Missing until the server gives gifts. */
  gifts?: Gift[]
  /** Waiting gifts with a decoration in them, kept apart because an app from before seasons would lose them. */
  pieces?: Gift[]
  freezes?: number
  /** What is owned of Tabitha's clothes. Missing until the server has her shop. */
  clothes?: Clothes
}

const withPieces = ({ pieces, ...r }: PastureServer): PastureServer =>
  pieces?.length ? { ...r, gifts: [...(r.gifts ?? []), ...pieces] } : r

/** Reads the farm and the server clock (SQL `pasture_open`). `tz` is the device's IANA zone. */
export async function openPasture(tz: string): Promise<PastureServer> {
  const { data, error } = await supabase.rpc('pasture_open', { p_tz: tz })
  if (error) throw new Error(error.message)
  return withPieces(data as PastureServer)
}

/** Saves the farm (SQL `pasture_commit`). `ok: false` means another device saved first; `state` is then the current farm. */
export async function commitPasture(
  rev: number,
  state: object,
  events: PastureEvent[],
): Promise<PastureServer> {
  const { data, error } = await supabase.rpc('pasture_commit', {
    p_rev: rev,
    p_state: state,
    p_events: events,
  })
  if (error) throw new Error(error.message)
  return withPieces(data as PastureServer)
}

/** Refusals that sending again can never fix. The device then takes the server's farm. Anything else is kept and retried. */
export const isPastureRefusal = (e: unknown) =>
  e instanceof Error &&
  /^(bad (state|day|event|price|coins|chapter)|no farm|not allowed)$/.test(e.message)
