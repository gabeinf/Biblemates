import { useCallback, useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import {
  applyServerEntries,
  bindJournalStore,
  getBoundJournalUser,
  getJournal,
  notifyJournal,
  settleSentEntry,
} from '../lib/journal-store'
import { useJournal } from './use-journal'
import { fetchEntries, isRefusedEntry, sendEntry } from '../services/journal'

const RETRY_MS = 30_000

/** Mounted once in the signed-in area: sends what was written offline and brings what another phone wrote. */
export function useJournalSync(userId: string | null) {
  bindJournalStore(userId) // silent and idempotent
  useEffect(() => {
    notifyJournal()
  }, [userId])

  const { unsent } = useJournal()
  const pending = unsent.length
  const flushing = useRef(false)

  const flush = useCallback(async () => {
    if (!userId || flushing.current) return
    flushing.current = true
    const same = () => getBoundJournalUser() === userId
    try {
      for (const id of [...getJournal().unsent]) {
        const e = getJournal().entries[id]
        if (!same() || !e) break
        try {
          await sendEntry(userId, e)
        } catch (err) {
          if (isRefusedEntry(err)) continue
          break // offline or a server blip: everything waits
        }
        if (same()) settleSentEntry(e)
      }
    } finally {
      flushing.current = false
    }
  }, [userId])

  const pull = useCallback(async () => {
    if (!userId) return
    try {
      const rows = await fetchEntries()
      if (getBoundJournalUser() === userId) applyServerEntries(rows)
    } catch {
      // offline: the phone's own copy stands
    }
  }, [userId])

  useEffect(() => {
    if (!userId || !pending) return
    flush()
    const t = setInterval(flush, RETRY_MS)
    return () => clearInterval(t)
  }, [userId, pending, flush])

  useEffect(() => {
    flush().then(pull)
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') flush().then(pull)
    })
    return () => sub.remove()
  }, [flush, pull])
}
