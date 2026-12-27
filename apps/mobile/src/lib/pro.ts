/**
 * Whether the signed-in player may use the app: everyone needs an active subscription (RevenueCat's, a sandbox one from TestFlight
 * too). The store is asked at launch, whenever the app comes back and whenever something is bought; its last answer is kept per
 * account, so nobody who has paid waits for it or is locked out by a bad connection.
 */
import { useEffect, useSyncExternalStore } from 'react'
import type { CustomerInfo } from 'react-native-purchases'
import { customerInfo, playsAs, purchasesConfigured, watchCustomerInfo } from './purchases'
import { readSaved, writeSaved } from './quest-store'

/** How long a subscriber stays in after the end when the store cannot be asked whether it was renewed. */
export const GRACE_MS = 3 * 86_400_000
/** A store that says nothing for this long counts as out of reach. A later answer is still taken. */
export const SILENT_MS = 6000

/** The store's last answer. `until`: when it ends, or ended; null: no end, or there never was one. */
export type Known = { pro: boolean; until: number | null; sandbox: boolean }
export type Pro = {
  /** In the app, or on the page before it. */
  open: boolean
  store: 'asking' | 'answered' | 'silent'
  known: Known | null
}
/** Development only: pretends, whatever the store says. */
export type DevPro = 'real' | 'on' | 'off'

const KEY = 'pro:'
const DEV_KEY = 'dev:pro'
let player: string | null = null
let state: Pro = { open: false, store: 'asking', known: null }
const listeners = new Set<() => void>()

export const getDevPro = (): DevPro => {
  const saved = __DEV__ ? readSaved(DEV_KEY) : null
  return saved === 'on' || saved === 'off' ? saved : 'real'
}

function isOpen(store: Pro['store'], known: Known | null) {
  const dev = getDevPro()
  if (dev !== 'real') return dev === 'on'
  if (!purchasesConfigured()) return true // CI, web, a build without a key; check-release-env refuses a release without one
  if (store === 'answered') return !!known?.pro
  return !!known?.pro && (known.until === null || Date.now() < known.until + GRACE_MS)
}

function set(store: Pro['store'], known = state.known) {
  state = { open: isOpen(store, known), store, known }
  listeners.forEach((l) => l())
}

export function setDevPro(to: DevPro) {
  writeSaved(DEV_KEY, to)
  set(state.store)
}

function readKnown(id: string): Known | null {
  try {
    const k = JSON.parse(readSaved(KEY + id) ?? 'null') as Partial<Known> | null
    if (typeof k?.pro !== 'boolean') return null
    return { pro: k.pro, until: typeof k.until === 'number' ? k.until : null, sandbox: !!k.sandbox }
  } catch {
    return null
  }
}

/** Of several subscriptions the one that lasts longest; of ended ones the last to end. */
export function knownFrom(info: CustomerInfo): Known {
  const active = Object.values(info.entitlements.active)
  const [best] = (active.length ? active : Object.values(info.entitlements.all)).sort(
    (a, b) => (b.expirationDateMillis ?? Infinity) - (a.expirationDateMillis ?? Infinity),
  )
  return {
    pro: active.length > 0,
    until: best?.expirationDateMillis ?? null,
    sandbox: !!best?.isSandbox,
  }
}

/** The account whose answer this is, before its first screen. Signing out keeps the last one until somebody else is in. */
function bindPro(id: string | null) {
  if (!id || id === player) return
  player = id
  const known = readKnown(id)
  const store = purchasesConfigured() ? 'asking' : 'answered' // no key, nobody to ask
  state = { open: isOpen(store, known), store, known }
}

function answer(id: string, info: CustomerInfo | null) {
  if (!info || id !== player) return
  const known = knownFrom(info)
  writeSaved(KEY + id, JSON.stringify(known))
  set('answered', known)
}
const silent = (id: string) => {
  if (id === player) set('silent')
}

/** Asks the store itself, past the phone's own copy: for "Try again", and for a gift that nothing on this phone tells of. */
export async function refreshPro(): Promise<void> {
  const id = player
  if (!id || !purchasesConfigured()) return
  await customerInfo(true).then(
    (info) => answer(id, info),
    () => silent(id),
  )
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export function usePro(userId: string | null): Pro {
  bindPro(userId)
  const pro = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  )
  useEffect(() => {
    if (!userId || !purchasesConfigured()) return
    playsAs(userId)
    const late = setTimeout(() => state.store === 'asking' && silent(userId), SILENT_MS)
    const stop = watchCustomerInfo(
      (info) => answer(userId, info),
      () => silent(userId),
    )
    return () => {
      clearTimeout(late)
      stop()
    }
  }, [userId])
  return pro
}
