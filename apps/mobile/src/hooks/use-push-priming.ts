import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'expo-router'
import { answerPushPriming, shouldPrimePush } from '../services/notifications'
import { useReadingView } from './use-reading-state'
import { useSessionState } from './use-session-state'

const TABS = ['/today', '/study', '/circle', '/quests', '/pasture', '/home']

/**
 * Our explainer before the OS push prompt, offered once after the user's first finished guided session or reading
 * (the check-in celebration offers it too). It waits until they are back on a tab, never over a session or a reader,
 * and `shouldPrimePush` keeps it to a single answer for good.
 */
export function usePushPriming(userId: string | null) {
  const pathname = usePathname()
  const sessions = useSessionState()
  const reading = useReadingView()
  const earned = sessions.done.length > 0 || reading.log.length > 0
  const tried = useRef(false)
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (!earned || tried.current || !TABS.includes(pathname)) return
    tried.current = true
    shouldPrimePush().then(
      (ok) => setAsking(ok),
      () => {},
    )
  }, [earned, pathname])
  const answer = useCallback(
    (yes: boolean) => {
      setAsking(false)
      if (userId) answerPushPriming(userId, yes).catch((e) => console.warn('push priming', e))
    },
    [userId],
  )
  return { asking, answer }
}
