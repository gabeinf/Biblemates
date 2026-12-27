/**
 * "You just finished onboarding": set when the account is created, read once by Today (the sheep's welcome bubble and
 * the first goal already done). In memory only: a fresh launch is never a first welcome.
 */
import { useSyncExternalStore } from 'react'

/** `lost`: they signed up for a circle and are not in it, and this is why (full, closed, or a replaced code). */
export type Welcome = { name: string; lost?: string }

let welcome: Welcome | null = null
const listeners = new Set<() => void>()
const set = (next: Welcome | null) => {
  welcome = next
  listeners.forEach((l) => l())
}

export const setWelcome = (name: string, lost?: string) => set(lost ? { name, lost } : { name })
export const clearWelcome = () => set(null)
/** In a circle now: that is over, the welcome itself is not. */
export const seated = () => welcome?.lost && setWelcome(welcome.name)
export const getWelcome = () => welcome

export const useWelcome = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    getWelcome,
    getWelcome,
  )
