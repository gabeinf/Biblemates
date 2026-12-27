import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { now as clockNow } from '../lib/clock'
import {
  applyServerToday,
  bindTodayStore,
  getBoundTodayUser,
  getTodayState,
  notifyToday,
  refreshToday,
  rollbackPendingGoal,
  settlePendingGoal,
  settlePendingWeather,
} from '../lib/today-store'
import { dayKey, msUntilMidnight } from '../lib/quests'
import {
  completeDailyGoal,
  fetchTodayServer,
  isPermanentGoalError,
  saveHeartWeather,
} from '../services/today'
import { qk } from './queries'
import { useTodayState } from './use-today-state'

const RETRY_MS = 30_000

/**
 * Mounted once in the signed-in area (same pattern as useQuestSync). Loads the user's saved day, applies the midnight
 * reset, sends unsynced goals and weather to the server (retrying while offline or while the server is unreachable),
 * and pulls today's rows so a reinstall or a second device shows the same day.
 */
export function useTodaySync(userId: string | null) {
  const qc = useQueryClient()
  bindTodayStore(userId) // silent and idempotent, so events fired by the first screen are not lost
  useEffect(() => {
    notifyToday()
  }, [userId])

  const s = useTodayState()
  const pending = s.pending.length + (s.pendingWeather ? 1 : 0)
  const flushing = useRef(false)

  const flush = useCallback(async () => {
    if (!userId || flushing.current) return
    flushing.current = true
    const same = () => getBoundTodayUser() === userId // the account may change under any await
    try {
      // Re-read after every await, so a goal finished mid-flight is sent in the same pass.
      for (let g = getTodayState().pending[0]; g && same(); g = getTodayState().pending[0]) {
        try {
          await completeDailyGoal(g.day, g.key)
        } catch (e) {
          if (!same()) break
          if (!isPermanentGoalError(e)) break // offline or a server blip: keep it and retry later
          rollbackPendingGoal(g)
          continue
        }
        if (!same()) break // the account changed while this was in flight: leave it alone
        settlePendingGoal(g)
        qc.invalidateQueries({ queryKey: qk.seeds })
        qc.invalidateQueries({ queryKey: qk.streak(userId) })
      }
      const w = getTodayState().pendingWeather
      if (w && same()) {
        try {
          await saveHeartWeather(w.day, w.weather)
          if (same()) settlePendingWeather(w)
        } catch (e) {
          if (same() && isPermanentGoalError(e)) settlePendingWeather(w) // a refusal will never succeed: drop it
        }
      }
    } finally {
      flushing.current = false
    }
  }, [qc, userId])

  const pull = useCallback(async () => {
    if (!userId) return
    const day = dayKey(clockNow())
    try {
      const server = await fetchTodayServer(day)
      if (getBoundTodayUser() === userId) applyServerToday(server)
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
    // Pull after the first flush so our own unsent choices are not overwritten by older server rows.
    flush().then(pull)
  }, [userId, flush, pull])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return
      refreshToday()
      flush().then(pull)
    })
    return () => sub.remove()
  }, [flush, pull])

  // Reset at the next local midnight, then schedule the next one.
  const [resets, setResets] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => {
      refreshToday()
      setResets((n) => n + 1)
      pull()
    }, msUntilMidnight(new Date()) + 1000)
    return () => clearTimeout(t)
  }, [resets, pull])
}
