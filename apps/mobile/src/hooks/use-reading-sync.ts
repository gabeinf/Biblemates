import { useCallback, useEffect, useRef } from 'react'
import { Alert, AppState } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import {
  applyServerReading,
  bindReadingStore,
  dropReadingOp,
  getBoundReadingUser,
  getReadingState,
  getSettledCount,
  notifyReading,
  onRetryReading,
  setReadingFailed,
  settleReadingOp,
} from '../lib/reading-store'
import { getPlan, setPlans } from '../lib/plans'
import { fetchPlans } from '../services/content'
import { fetchReadingServer, isPermanentReadingError, sendOp } from '../services/reading'
import { qk } from './queries'
import { useReadingState } from './use-reading-state'

const RETRY_MS = 30_000

/**
 * Mounted once in the signed-in area (same pattern as useTodaySync). Loads the user's saved Study state, sends
 * unsent readings, plan starts, highlights and notes in order (retrying while offline or while the server is
 * unreachable), and pulls the server's rows so a reinstall or a second device shows the same Study tab.
 */
export function useReadingSync(userId: string | null) {
  const qc = useQueryClient()
  bindReadingStore(userId) // silent and idempotent, so events fired by the first screen are not lost
  useEffect(() => {
    notifyReading()
  }, [userId])

  const pending = useReadingState().outbox.length
  const flushing = useRef(false)

  const flush = useCallback(async () => {
    if (!userId || flushing.current) return
    flushing.current = true
    const same = () => getBoundReadingUser() === userId // the account may change under any await
    try {
      // Re-read after every await, so a reading finished mid-flight is sent in the same pass.
      for (let op = getReadingState().outbox[0]; op && same(); op = getReadingState().outbox[0]) {
        try {
          await sendOp(op)
        } catch (e) {
          if (!same()) break
          if (!isPermanentReadingError(e)) break // offline or a server blip: keep it and retry later
          dropReadingOp(op.id)
          if (op.t === 'hl') Alert.alert('Highlight not saved', 'Tap the color again to retry.')
          continue
        }
        if (!same()) break // the account changed while this was in flight: leave it alone
        if (op.t === 'read') {
          // Refresh the balance and streak first, so the chip never dips between "unconfirmed" and "in the ledger".
          await Promise.all([
            qc.invalidateQueries({ queryKey: qk.seeds }),
            qc.invalidateQueries({ queryKey: ['streak'] }),
          ])
          if (!same()) break
        }
        settleReadingOp(op.id)
      }
    } finally {
      flushing.current = false
    }
  }, [qc, userId])

  const pull = useCallback(async () => {
    if (!userId) return
    try {
      const settled = getSettledCount()
      const [base, plans] = await Promise.all([
        fetchReadingServer(),
        fetchPlans().catch(() => undefined),
      ])
      // An op that settled while the request was in flight may be missing from these rows: the next pull has it.
      if (getBoundReadingUser() !== userId) return
      // Plans first, and never without them if I am in one this phone has not heard of: it would look like none.
      if (plans !== undefined) setPlans(plans)
      else if (Object.keys(base.plans).some((id) => !getPlan(id))) throw new Error('no plans')
      setReadingFailed(false)
      if (getSettledCount() === settled) applyServerReading(base)
    } catch {
      // offline or not reachable: the device's own state is still correct
      if (getBoundReadingUser() === userId) setReadingFailed(true)
    }
  }, [userId])

  // Nothing known on this device yet: keep asking, and let the screens ask too.
  const { known } = useReadingState()
  useEffect(() => {
    if (!userId || known) return
    const again = () => void flush().then(pull)
    onRetryReading(again)
    const t = setInterval(again, RETRY_MS)
    return () => {
      onRetryReading(() => undefined)
      clearInterval(t)
    }
  }, [userId, known, flush, pull])

  useEffect(() => {
    if (!userId || !pending) return
    flush()
    const t = setInterval(flush, RETRY_MS)
    return () => clearInterval(t)
  }, [userId, pending, flush])

  useEffect(() => {
    // Pull after the first flush so our own unsent choices are replayed on top of the fresh rows.
    flush().then(pull)
  }, [userId, flush, pull])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') flush().then(pull)
    })
    return () => sub.remove()
  }, [flush, pull])
}
