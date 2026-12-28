/**
 * Whether this player allowed Scripture chat to send what they write to the AI companies (App Store guideline 5.1.2(i)).
 * Per account, on this device only. Not in the secure store: the iOS keychain outlives the app, and a reinstall has to ask again.
 */
import { useSyncExternalStore } from 'react'
import { Alert } from 'react-native'
import { readLocal, writeLocal } from './pasture-storage'

/** What the player agrees to: new wording that sends more, or to somebody else, needs a new version here. */
const keyOf = (userId: string) => `chat-ai:v1:${userId}`
const known = new Map<string, boolean>()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))

export function chatAllowed(userId: string | null): boolean {
  if (!userId) return false
  if (!known.has(userId)) known.set(userId, readLocal(keyOf(userId)) === 'yes')
  return known.get(userId)!
}

export function allowChat(userId: string | null, on: boolean) {
  if (!userId) return
  const saved = writeLocal(keyOf(userId), on ? 'yes' : 'no')
  if (!saved) Alert.alert('Could not save', 'Try again.')
  // a "no" counts at once even when it could not be saved, a "yes" only when it was
  known.set(userId, on && saved)
  listeners.forEach((l) => l())
}

export const useChatAllowed = (userId: string | null) => {
  const get = () => chatAllowed(userId)
  return useSyncExternalStore(subscribe, get, get)
}
