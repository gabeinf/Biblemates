/**
 * Online state for React Query (pauses fetches while offline, resumes them on reconnect).
 * No NetInfo dependency: on web React Query already listens to the browser's online/offline
 * events; on native we probe the Supabase host, where any HTTP answer means "online" and only a
 * thrown fetch (no route, DNS, timeout) means "offline".
 * shortcut: polling probe, not push events; swap in @react-native-community/netinfo if battery or latency matters.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { AppState, Platform } from 'react-native'
import { onlineManager } from '@tanstack/react-query'

const PROBE_URL = `${process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''}/auth/v1/health`
const PROBE_TIMEOUT_MS = 5_000
export const PROBE_INTERVAL_MS = 15_000

/** Probes the network once and updates React Query's online state. */
export async function checkOnline(): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS)
  let online = true
  try {
    await fetch(PROBE_URL, { method: 'HEAD', signal: controller.signal })
  } catch {
    online = false
  } finally {
    clearTimeout(timer)
  }
  onlineManager.setOnline(online)
  return online
}

export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
  )
}

/** Keeps the online state fresh on native: at launch, on returning to the app, and on a slow timer. */
export function useOnlineProbe() {
  useEffect(() => {
    if (Platform.OS === 'web') return
    void checkOnline()
    const timer = setInterval(() => void checkOnline(), PROBE_INTERVAL_MS)
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void checkOnline())
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [])
}
