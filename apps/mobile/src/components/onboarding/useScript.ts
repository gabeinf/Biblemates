import { useCallback, useEffect, useRef } from 'react'
import { useFocusEffect } from 'expo-router'

/** Schedules `fn` after `ms`; every timer set through it dies when the screen loses focus (the lab's `at()` rule). */
export type At = (ms: number, fn: () => void) => void

/**
 * Runs a screen's timed script each time the screen gains focus, and stops every timer it set when the screen changes.
 * The script must be safe to run again (it sets state; it never toggles it), since coming back to a screen replays it.
 * Returns the same `at` for timers an event starts later (a wrong word, a finished hold); it does nothing off focus.
 */
export function useScript(script: (at: At) => void): At {
  const latest = useRef(script)
  // Before the focus effect below, so the first run already sees this render's script.
  useEffect(() => {
    latest.current = script
  })
  const current = useRef<At | null>(null)
  useFocusEffect(
    useCallback(() => {
      const timers = new Set<ReturnType<typeof setTimeout>>()
      const at: At = (ms, fn) => {
        const t = setTimeout(() => {
          timers.delete(t)
          fn()
        }, ms)
        timers.add(t)
      }
      current.current = at
      latest.current(at)
      return () => {
        current.current = null
        timers.forEach(clearTimeout)
        timers.clear()
      }
    }, []),
  )
  return useCallback((ms, fn) => current.current?.(ms, fn), [])
}
