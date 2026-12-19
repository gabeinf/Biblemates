import { useSyncExternalStore } from 'react'

/**
 * Tiny global store for the native tab bar's visibility, so a screen (e.g. the
 * Bible reader) can tuck the bar away while the user reads.
 */
let hidden = false
const listeners = new Set<() => void>()

export function setTabBarHidden(next: boolean) {
  if (next === hidden) return
  hidden = next
  listeners.forEach((l) => l())
}

export function useTabBarHidden() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => hidden,
  )
}

export type TabBarTint = { bg: string; label: string; active: string }
let tint: TabBarTint | null = null
const tintListeners = new Set<() => void>()

/** A screen's own tab bar colors (Circle: cream bar, brown labels). Pass null to go back to the theme's. */
export function setTabBarTint(next: TabBarTint | null) {
  if (next === tint) return
  tint = next
  tintListeners.forEach((l) => l())
}

export function useTabBarTint() {
  return useSyncExternalStore(
    (l) => {
      tintListeners.add(l)
      return () => tintListeners.delete(l)
    },
    () => tint,
  )
}
