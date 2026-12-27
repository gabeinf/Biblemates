import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { useGlobalSearchParams, usePathname } from 'expo-router'
import { useIsOnline } from '../lib/online'
import { addReading, bindMinutes, readerMoved, sendMinutes, TICK_MS } from '../lib/reading-minutes'
import { useRewardState } from '../lib/rewards'
import { sendReading } from '../services/rewards'
import { qk } from './queries'

/** Counts the time in the reader while it is in front, and sends it, also what was read without a connection. */
export function useReadingMinutes(userId: string | null) {
  const qc = useQueryClient()
  const online = useIsOnline()
  const { on } = useRewardState()
  const reading = usePathname() === '/reader'
  const { book, chapter } = useGlobalSearchParams<{ book?: string; chapter?: string }>()
  const [active, setActive] = useState(AppState.currentState !== 'background')
  bindMinutes(userId) // idempotent

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'))
    return () => sub.remove()
  }, [])

  const send = useCallback(async () => {
    if (on && (await sendMinutes(sendReading))) void qc.invalidateQueries({ queryKey: qk.seeds })
  }, [on, qc])

  useEffect(() => {
    if (userId && online && active) void send()
  }, [userId, online, active, send])

  useEffect(() => {
    if (reading) readerMoved() // it was opened, or a page was turned
  }, [reading, book, chapter])

  useEffect(() => {
    if (!userId || !reading || !active) return
    let from = Date.now()
    const tick = () => {
      addReading(from)
      from = Date.now()
      void send()
    }
    const t = setInterval(tick, TICK_MS)
    return () => {
      clearInterval(t)
      tick() // the part since the last one
    }
  }, [userId, reading, active, send])
}
