/**
 * The player's own sheep look, kept on the device first (so it shows at once, offline, and before there is an account) and
 * synced to `profiles.sheep_look` by hooks/use-my-look.ts. Same storage as the quest store.
 */
import { useSyncExternalStore } from 'react'
import { readSaved, writeSaved } from './quest-store'
import { DEFAULT_LOOK, parseLook, type SheepLook } from './sheepLook'

const KEY = 'sheep-look:v1'
type Saved = { look: SheepLook; dirty: boolean }

function load(): Saved {
  try {
    const raw = readSaved(KEY)
    if (raw) {
      const j = JSON.parse(raw) as { look?: unknown; dirty?: unknown }
      return { look: parseLook(j.look), dirty: j.dirty === true }
    }
  } catch {
    // a corrupt save is the default look
  }
  return { look: DEFAULT_LOOK, dirty: false }
}

let state: Saved = load()
const listeners = new Set<() => void>()
const commit = (next: Saved) => {
  state = next
  writeSaved(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

export const getMyLook = () => state.look
export const isLookDirty = () => state.dirty
export const subscribeLook = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))
/** A pick by the player: applies at once, and waits to be synced. */
export const setMyLook = (look: SheepLook) => commit({ look, dirty: true })
/** The server's copy, adopted only while nothing local is waiting to be synced. */
export const adoptRemoteLook = (look: SheepLook) => {
  if (!state.dirty) commit({ look, dirty: false })
}
export const markLookSynced = (synced: SheepLook) => {
  if (state.look === synced) commit({ look: state.look, dirty: false })
}

/** The player's own look (device copy: instant, offline). */
export const useMyLook = () => useSyncExternalStore(subscribeLook, getMyLook, getMyLook)
