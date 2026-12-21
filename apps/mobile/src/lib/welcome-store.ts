/**
 * "You just finished onboarding": set when the account is created, read once by Today (the sheep's welcome bubble and
 * the first goal already done). In memory only: a fresh launch is never a first welcome.
 */
import { useSyncExternalStore } from 'react'

export type Welcome = { name: string }

let welcome: Welcome | null = null
const listeners = new Set<() => void>()
const set = (next: Welcome | null) => {
  welcome = next
  listeners.forEach((l) => l())
}

export const setWelcome = (name: string) => set({ name })
export const clearWelcome = () => set(null)
export const getWelcome = () => welcome

export const useWelcome = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    getWelcome,
    getWelcome,
  )
