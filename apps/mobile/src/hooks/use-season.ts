import { useCallback, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { addClothes } from '../lib/closet'
import { bindSeason, seasonUser, setSeason, useSeason, type Season } from '../lib/season'
import { collectStop, fetchSeason } from '../services/season'
import { qk } from './queries'

/**
 * Mounted once in the signed-in area. Hears the season at the start, on coming back to the app and whenever something was
 * earned (everything that pays invalidates `qk.seeds`). Offline: what it heard last.
 */
export function useSeasonSync(userId: string | null) {
  bindSeason(userId) // silent and idempotent, so the first screen shows the last copy
  const qc = useQueryClient()
  const { data } = useQuery({
    queryKey: [...qk.seeds, 'season', userId],
    queryFn: fetchSeason,
    enabled: !!userId,
    staleTime: 0,
  })
  useEffect(() => {
    if (data !== undefined) setSeason(userId, data)
  }, [userId, data])
  const got = useSeason()?.got.length
  useEffect(() => {
    if (got) void qc.invalidateQueries({ queryKey: [...qk.seeds, 'gifts', userId] })
  }, [got, qc, userId])
}

/** After this a tap counts as lost and may be repeated: the server gives once, however often it is asked. */
const GIVE_UP_MS = 12_000

/** Collects one stop. True: it is the player's. False: it did not go through. Null: that stop is being collected already. */
export function useCollect() {
  const busy = useRef(new Set<number>())
  return useCallback(async (season: Season, stop: number): Promise<boolean | null> => {
    if (busy.current.has(stop)) return null
    busy.current.add(stop)
    const who = seasonUser()
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const late = new Promise<never>((_, no) => {
        timer = setTimeout(() => no(new Error('timeout')), GIVE_UP_MS)
      })
      const next = await Promise.race([collectStop(season.id, stop), late])
      setSeason(who, next)
      const wear = season.rewards[stop - 1]?.wear
      if (wear && who === seasonUser()) addClothes(wear)
      return true
    } catch {
      return false
    } finally {
      clearTimeout(timer)
      busy.current.delete(stop)
    }
  }, [])
}
