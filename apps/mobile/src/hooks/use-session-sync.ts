import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { now as clockNow } from '../lib/clock'
import {
  bindSessionStore,
  getBoundSessionUser,
  getSessionState,
  notifySessions,
  refreshSessions,
  rollbackPendingSession,
  settlePendingSave,
  settlePendingSession,
} from '../lib/session-store'
import { heardSessions } from '../lib/session-events'
import { dayKey, msUntilMidnight } from '../lib/quests'
import {
  completeGuidedSession,
  fetchSessionsServer,
  isPermanentSessionError,
  saveSessionProgress,
} from '../services/sessions'
import { qk } from './queries'
import { useSessionState } from './use-session-state'

const RETRY_MS = 30_000

/**
 * Mounted once in the signed-in area (same pattern as useTodaySync). Loads the user's saved sessions, applies the
 * local-midnight reset, sends unsynced completions and Resume points (retrying while offline) and pulls today's rows so
 * a reinstall or a second device shows the same day.
 */
export function useSessionSync(userId: string | null) {
  const qc = useQueryClient()
  bindSessionStore(userId) // silent and idempotent, so events fired by the first screen are not lost
  useEffect(() => {
    notifySessions()
  }, [userId])

  const s = useSessionState()
  const pending = s.pending.length + s.saves.length
  const flushing = useRef(false)

  const flush = useCallback(async () => {
    if (!userId || flushing.current) return
    flushing.current = true
    const same = () => getBoundSessionUser() === userId // the account may change under any await
    try {
      // Completions first (they pay), re-reading after every await so one finished mid-flight goes out in the same pass.
      for (let p = getSessionState().pending[0]; p && same(); p = getSessionState().pending[0]) {
        try {
          await completeGuidedSession(p.day, p.id, p.ctx)
        } catch (e) {
          if (!same()) break
          if (!isPermanentSessionError(e)) break // offline or a server blip: keep it and retry later
          rollbackPendingSession(p)
          continue
        }
        if (!same()) break
        settlePendingSession(p)
        qc.invalidateQueries({ queryKey: qk.seeds })
        qc.invalidateQueries({ queryKey: qk.streak(userId) })
      }
      for (let p = getSessionState().saves[0]; p && same(); p = getSessionState().saves[0]) {
        // A save for a session that has since finished is moot (the completion cleared it server-side).
        const moot = getSessionState().done.includes(p.id) && p.day === getSessionState().day
        try {
          if (!moot) await saveSessionProgress(p.day, p.id, p.step, p.ctx)
        } catch (e) {
          if (!same() || !isPermanentSessionError(e)) break
        }
        if (same()) settlePendingSave(p)
      }
    } finally {
      flushing.current = false
    }
  }, [qc, userId])

  const pull = useCallback(async () => {
    if (!userId) return
    try {
      const server = await fetchSessionsServer(dayKey(clockNow()))
      if (getBoundSessionUser() === userId) heardSessions(server)
    } catch {
      // offline or not reachable: the device's own day is still correct
    }
  }, [userId])

  useEffect(() => {
    if (!userId || !pending) return
    flush()
    const t = setInterval(flush, RETRY_MS)
    return () => clearInterval(t)
  }, [userId, pending, flush])

  useEffect(() => {
    // Pull after the first flush so our own unsent completions are not overwritten by older server rows.
    flush().then(pull)
  }, [userId, flush, pull])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return
      refreshSessions()
      flush().then(pull)
    })
    return () => sub.remove()
  }, [flush, pull])

  // Reset at the next local midnight, then schedule the next one.
  const [resets, setResets] = useState(0)
  useEffect(() => {
    const t = setTimeout(
      () => {
        refreshSessions()
        setResets((n) => n + 1)
        pull()
      },
      msUntilMidnight(new Date()) + 1000,
    )
    return () => clearTimeout(t)
  }, [resets, pull])
}
