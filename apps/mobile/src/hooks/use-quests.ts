import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import {
  bindQuestStore,
  getQuestState,
  notifyQuests,
  refreshQuests,
  settlePendingClaim,
} from '../lib/quest-store'
import { msUntilMidnight } from '../lib/quests'
import { claimQuestCrate, isPermanentClaimError } from '../services/quests'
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

  const pending = useQuestState().pending.length
  const flushing = useRef(false)
  const flush = useCallback(async () => {
    if (flushing.current) return
    flushing.current = true
    try {
      for (const claim of getQuestState().pending) {
        try {
          await claimQuestCrate(claim.day, claim.tier, claim.done)
        } catch (e) {
          if (!isPermanentClaimError(e)) break // offline or a server blip: keep it and retry later
        }
        settlePendingClaim(claim)
        qc.invalidateQueries({ queryKey: qk.seeds })
      }
    } finally {
      flushing.current = false
    }
  }, [qc])

  useEffect(() => {
    if (!userId || !pending) return
    flush()
    const t = setInterval(flush, RETRY_MS)
    return () => clearInterval(t)
  }, [userId, pending, flush])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return
      refreshQuests()
      flush()
    })
    return () => sub.remove()
  }, [flush])

  // Daily reset: refresh at the next local midnight, then again after it.
  const [midnights, setMidnights] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => {
      refreshQuests()
      setMidnights((n) => n + 1)
    }, msUntilMidnight(new Date()) + 1000)
    return () => clearTimeout(t)
  }, [midnights])
}
