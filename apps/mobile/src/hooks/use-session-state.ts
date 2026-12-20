import { useSyncExternalStore } from 'react'
import { getSessionState, subscribeSessions } from '../lib/session-store'
import type { SessionState } from '../lib/session-state'

export const useSessionState = (): SessionState =>
  useSyncExternalStore(subscribeSessions, getSessionState)
