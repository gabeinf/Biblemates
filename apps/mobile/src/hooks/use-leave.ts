import { useCallback } from 'react'
import { useRouter, type Href } from 'expo-router'

/** Back to where this screen was opened from; with nothing behind it (a link, a relaunch) to a tab. */
export function useLeave(tab: Href = '/today') {
  const router = useRouter()
  return useCallback(
    () => (router.canGoBack() ? router.back() : router.replace(tab)),
    [router, tab],
  )
}
