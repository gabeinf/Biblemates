/**
 * "You just finished onboarding": set when the account is created, read once by Today (the sheep's welcome bubble and
 * the first goal already done). In memory only: a fresh launch is never a first welcome.
 */
import { useSyncExternalStore } from 'react'

/** `full`: the circle they signed up for had no seat left by then, so they have none yet. */
export type Welcome = { name: string; full?: boolean }

let welcome: Welcome | null = null
const listeners = new Set<() => void>()
const set = (next: Welcome | null) => {
  welcome = next
  listeners.forEach((l) => l())
}

export const setWelcome = (name: string, full = false) => set(full ? { name, full } : { name })
export const clearWelcome = () => set(null)
/** In a circle now: "that circle is full" is over, the welcome itself is not. */
export const seated = () => welcome?.full && setWelcome(welcome.name)
export const getWelcome = () => welcome

export const useWelcome = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    getWelcome,
    getWelcome,
  )
