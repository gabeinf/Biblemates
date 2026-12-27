/**
 * The player's own sheep look, kept on the device first (so it shows at once, offline, and before there is an account) and
 * synced to `profiles.sheep_look` by hooks/use-my-look.ts. Same storage as the quest store.
 */
import { useSyncExternalStore } from 'react'
import { readSaved, writeSaved } from './quest-store'
import { DEFAULT_LOOK, parseLook, type SheepLook } from './sheepLook'

const KEY = 'sheep-look:v1'
/**
 * `owner`: the account the look belongs to; none for one picked in onboarding, before there is an account.
 * `draft`: that onboarding pick, set aside while an account is signed in that may not be the one it was made for.
 */
type Saved = { look: SheepLook; dirty: boolean; owner?: string; draft?: SheepLook }

function load(): Saved {
  try {
    const raw = readSaved(KEY)
    if (raw) {
      const j = JSON.parse(raw) as { look?: unknown; dirty?: unknown; owner?: unknown; draft?: unknown }
      return {
        look: parseLook(j.look),
        dirty: j.dirty === true,
        owner: typeof j.owner === 'string' ? j.owner : undefined,
        draft: j.draft ? parseLook(j.draft) : undefined,
      }
    }
  } catch {
    // a corrupt save is the default look
  }
  return { look: DEFAULT_LOOK, dirty: false }
}

let state: Saved = load()
const listeners = new Set<() => void>()
const commit = (next: Partial<Saved>) => {
  state = { ...state, ...next }
  writeSaved(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

/**
 * Who is signed in (null: nobody). A look picked before signing in is never given to the account: it waits until
 * `claimLook` says the account is the one just made for it, or comes back on sign-out. Another account's is forgotten.
 */
export function bindLook(userId: string | null) {
  const owner = userId ?? undefined
  if (state.owner === owner) return
  if (!state.owner) commit({ look: DEFAULT_LOOK, dirty: false, owner, draft: state.dirty ? state.look : undefined })
  else {
    const back = owner ? undefined : state.draft
    commit({ look: back ?? DEFAULT_LOOK, dirty: !!back, owner, draft: undefined })
  }
}
/** This account was just made with the onboarding sheep (the sign-up call wrote it): it is theirs. */
export function claimLook(userId: string) {
  bindLook(userId)
  if (state.draft) commit({ look: state.draft, dirty: false, draft: undefined })
}
/** The player is in the app: the onboarding pick is over. */
export const forgetDraftLook = () => {
  if (state.draft) commit({ draft: undefined })
}

export const getMyLook = () => state.look
export const isLookDirty = () => state.dirty
export const subscribeLook = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))
/** A pick by the player: applies at once, and waits to be synced. */
export const setMyLook = (look: SheepLook) => commit({ look, dirty: true })
/** Takes off what is not the player's. Not a pick: nothing new waits to be synced. */
export const undress = (off: Partial<SheepLook>) => {
  if (Object.keys(off).length) commit({ look: { ...state.look, ...off } })
}
/** The server's copy, adopted only while nothing local is waiting to be synced. */
export const adoptRemoteLook = (look: SheepLook) => {
  if (!state.dirty) commit({ look, dirty: false })
}
export const markLookSynced = (synced: SheepLook) => {
  if (state.look === synced) commit({ look: state.look, dirty: false })
}

/** The player's own look (device copy: instant, offline). */
export const useMyLook = () => useSyncExternalStore(subscribeLook, getMyLook, getMyLook)
