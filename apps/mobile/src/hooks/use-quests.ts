import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { now as clockNow } from '../lib/clock'
import {
  bindQuestStore,
  cratesOpened,
  getBoundQuestUser,
  getQuestState,
  notifyQuests,
  refreshQuests,
  setContent,
  settlePendingClaim,
} from '../lib/quest-store'
import { dayKey, msUntilNextReset } from '../lib/quests'
import { claimQuestCrate, fetchOpenedCrates, isPermanentClaimError } from '../services/quests'
import { fetchContent } from '../services/content'
import { qk } from './queries'
import { useQuestState } from './use-quest-state'

const RETRY_MS = 30_000

/**
 * Mounted once in the signed-in area. Loads the user's saved quests, applies the midnight / Sunday resets
 * (at the boundary and whenever the app returns to the foreground) and pays opened crates to the seed ledger,
 * retrying while offline.
 */
export function useQuestSync(userId: string | null) {
  const qc = useQueryClient()
  bindQuestStore(userId) // silent and idempotent, so events fired by the first screen are not lost
  useEffect(() => {
    notifyQuests()
  }, [userId])

  const { day, week, pending: claims } = useQuestState()
  // The next days are kept on the phone, so a day without a connection has its quests. Asked again each day and week, and on
  // coming back to the app.
  const { data: rows } = useQuery({
    queryKey: ['content', day, week],
    queryFn: () => fetchContent(),
    enabled: !!userId,
    staleTime: 0,
  })
  useEffect(() => {
    if (rows) setContent(rows)
  }, [rows])

  const pending = claims.length
  const flushing = useRef(false)
  const flush = useCallback(async () => {
    if (!userId || flushing.current) return
    flushing.current = true
    try {
      // Re-read after every await, so a crate opened mid-flight is paid in the same pass.
      for (let claim = getQuestState().pending[0]; claim; claim = getQuestState().pending[0]) {
        try {
          await claimQuestCrate(claim.day, claim.tier, claim.done)
        } catch (e) {
          if (!isPermanentClaimError(e)) break // offline or a server blip: keep it and retry later
        }
        if (getBoundQuestUser() !== userId) break // the account changed while this was in flight: leave it alone
        settlePendingClaim(claim)
        qc.invalidateQueries({ queryKey: qk.seeds })
      }
    } finally {
      flushing.current = false
    }
  }, [qc, userId])

  useEffect(() => {
    if (!userId || !pending) return
    flush()
    const t = setInterval(flush, RETRY_MS)
    return () => clearInterval(t)
  }, [userId, pending, flush])

  const pull = useCallback(async () => {
    if (!userId) return
    const day = dayKey(clockNow())
    const tiers = await fetchOpenedCrates(day).catch(() => []) // offline: this phone's own are known
    if (getBoundQuestUser() === userId) cratesOpened(day, tiers)
  }, [userId])

  useEffect(() => {
    void pull()
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return
      refreshQuests()
      flush()
      void pull()
    })
    return () => sub.remove()
  }, [flush, pull])

  // Resets: refresh at the next local midnight or Sunday 18:00, whichever is first, then schedule the next one.
  const [resets, setResets] = useState(0)
  useEffect(() => {
    const t = setTimeout(
      () => {
        refreshQuests()
        setResets((n) => n + 1)
      },
      msUntilNextReset(new Date()) + 1000,
    )
    return () => clearTimeout(t)
  }, [resets])
}
