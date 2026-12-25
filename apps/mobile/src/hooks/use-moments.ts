import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, Keyboard } from 'react-native'
import { usePathname, useRouter } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { busy, useUi } from '../components/pasture/store'
import { showCelebration } from '../lib/celebrations'
import { bindMoments, getHeld, getSeen, setMoment, TABS, useHeld, useSeen } from '../lib/moments'
import { useIsOnline } from '../lib/online'
import { questEvents } from '../lib/quest-events'
import { firstDue, meIn, nextMoment, withMe } from '../lib/shared-streak'
import { todayIso } from '../lib/study-day'
import { useSharedStreak } from './queries'
import { useReadingState } from './use-reading-state'
import { useSessionState } from './use-session-state'
import { useTodayState } from './use-today-state'

/** A tab settles first: the Circle's toast and sheep, the farm's own news (the night, a chapter, a season). */
const SETTLE_MS: Record<string, number> = { '/circle': 2600, '/pasture': 2500 }
/** How long a study just finished may take to reach the server before the screen goes with what is known. */
const UNHEARD_MS = 3500

/** Something finished today that the server has not heard of yet. */
function useUnsentStudy() {
  const today = todayIso()
  const sessions = useSessionState().pending.some((p) => p.day === today)
  const goals = useTodayState().pending.some((p) => p.day === today)
  const reading = useReadingState().outbox.some((o) => o.t === 'read' && o.day === today)
  return sessions || goals || reading
}

/**
 * The one queue for whatever wants the whole screen, mounted once in the signed-in area. It shows one thing at a time, only on a
 * tab, never over a session, the reader, a sheet or typing: my first study of the day, then what waits on opening the app (the
 * farm's own scenes, the finished study, the roll-up, a repair), and last the notification question (`clear`). `on`: the tabs are up.
 */
export function useMoments(userId: string | null, on: boolean) {
  bindMoments(userId) // silent and idempotent, like the other stores
  const qc = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  const online = useIsOnline()
  const { data: s, dataUpdatedAt, isError, refetch } = useSharedStreak()
  const seen = useSeen()
  const held = useHeld()
  const farmBusy = useUi(busy)
  const unsent = useUnsentStudy()

  // Each opening of the app looks once, with an answer that is newer than the opening.
  const [opened, setOpened] = useState(() => Date.now())
  const looked = useRef(0)
  const [clear, setClear] = useState(false)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return
      setOpened(Date.now())
      setClear(false)
      void refetch()
    })
    return () => sub.remove()
  }, [refetch])

  const [studyDone, setStudyDone] = useState(false)
  const old = s === null
  const onMilestone = useCallback(
    () => (old ? showCelebration(router, 'study') : setStudyDone(true)),
    [old, router],
  )

  const mine = !!s && meIn(s)
  const first = !!s && (mine || unsent) && firstDue(seen)
  const free = on && TABS.includes(pathname) && !held && !(pathname === '/pasture' && farmBusy)
  // each arrival on a tab looks again before the question may (derived state, set during render)
  const [wasFree, setWasFree] = useState(free)
  if (free !== wasFree) {
    setWasFree(free)
    setClear(false)
  }
  const freeSince = useRef(0)
  useEffect(() => {
    freeSince.current = free ? Date.now() : 0
  }, [free])

  useEffect(() => {
    if (!free || !userId) return
    let timer: ReturnType<typeof setTimeout>
    const show = (m: Parameters<typeof setMoment>[0]) => {
      setClear(false)
      setMoment(m)
      router.push('/together')
    }
    const look = () => {
      if (getHeld() || (pathname === '/pasture' && busy())) return // changed since: this effect runs again
      if (Keyboard.isVisible()) return void (timer = setTimeout(look, 2000))
      if (old) return setClear(true)
      if (!s) return void (isError && setClear(true))
      if (first) {
        const wait = freeSince.current + UNHEARD_MS - Date.now()
        if (mine) return show({ k: 'first', s })
        if (online && wait > 0) return void (timer = setTimeout(look, wait))
        return show({ k: 'first', s: withMe(s), guess: !online })
      }
      if (studyDone) {
        setStudyDone(false)
        return showCelebration(router, 'study')
      }
      if (looked.current !== opened) {
        if (dataUpdatedAt < opened) return void ((isError || !online) && setClear(true))
        const m = nextMoment(s, getSeen())
        if (m) return show(m)
        looked.current = opened
      }
      setClear(true)
    }
    timer = setTimeout(look, SETTLE_MS[pathname] ?? 500)
    return () => clearTimeout(timer)
  }, [
    free,
    userId,
    pathname,
    router,
    s,
    old,
    isError,
    dataUpdatedAt,
    opened,
    online,
    first,
    mine,
    studyDone,
    seen,
  ])

  // Being in lights my flame: the Circle tab, and the weekly quest that counts the nights.
  const lit = mine && s.circle
  useEffect(() => {
    if (!lit) return
    questEvents.circleFireLit()
    void qc.invalidateQueries({ queryKey: ['circleTonight'] })
  }, [lit, qc])

  return { onMilestone, clear: free && clear && !first && !studyDone }
}
