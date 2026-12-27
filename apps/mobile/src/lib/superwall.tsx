/**
 * Superwall (native). The web build uses superwall.web.tsx, because the SDK's native module
 * can't load there. RevenueCat makes the purchases; Superwall decides when to show a paywall.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { setFunnelSink, track } from './analytics'
import {
  CustomPurchaseControllerProvider,
  SuperwallExpoModule,
  SuperwallProvider,
  useSuperwall,
  useUser,
  type PublicSuperwallStore,
} from 'expo-superwall'
import { useAuthContext } from '../hooks/use-auth-context'
import {
  customerInfo,
  privacyUrl,
  superwallPurchaseController,
  superwallStatus,
  syncPurchasesUser,
  watchCustomerInfo,
} from './purchases'

// Public SDK keys, safe to ship in the app.
const apiKeys = {
  ios: 'pk_4rYoZCvxjo0KEo4ZMEWJ2',
  android: 'pk_UO1Gt3MYTn7Iz9X3kYK9x',
}

/** Nothing on screen after this long: the caller is told, and a paywall that still comes is only shown if it is still wanted. */
export const PAYWALL_LIMIT_MS = 5000

type Store = Pick<PublicSuperwallStore, 'getPresentationResult' | 'registerPlacement' | 'dismiss'>
/** Superwall's own actions, set by SuperwallSync: they wait until it is configured. */
let store: Store | null = null
let asked = 0
let current: Promise<boolean> | null = null
let up = false

type Options = {
  /** Still the place for a paywall? Asked when one is about to show, however late. */
  wanted: () => boolean
  onShown?: () => void
}

/**
 * Shows the paywall the dashboard has for this placement. True once it was on screen and is closed again (bought, restored or
 * neither); false when there was none: no campaign, an error, offline, or nothing after PAYWALL_LIMIT_MS. Never throws.
 */
export function showPaywall(placement: string, options: Options): Promise<boolean> {
  current ??= present(placement, options).finally(() => (current = null))
  return current
}

/** Closes the paywall if one is up. */
export function closePaywall() {
  if (up) store?.dismiss().catch(() => {})
}

function present(placement: string, { wanted, onShown }: Options) {
  const sw = store
  if (!sw) return Promise.resolve(false)
  return new Promise<boolean>((resolve) => {
    const id = `${placement}:${++asked}`
    let shown = false
    const settle = () => {
      clearTimeout(limit)
      resolve(shown)
    }
    const limit = setTimeout(settle, PAYWALL_LIMIT_MS)
    const mine = (run: () => void) => (e: { handlerId: string }) => e.handlerId === id && run()
    const end = mine(() => {
      subs.forEach((s) => s.remove())
      if (shown) up = false
      settle()
    })
    const subs = [
      SuperwallExpoModule.addListener(
        'onPaywallPresent',
        mine(() => {
          clearTimeout(limit)
          shown = up = true
          if (!wanted()) return closePaywall()
          track('paywall_shown', { placement })
          onShown?.()
        }),
      ),
      SuperwallExpoModule.addListener('onPaywallDismiss', end),
      SuperwallExpoModule.addListener('onPaywallSkip', end),
      SuperwallExpoModule.addListener('onPaywallError', end),
    ]
    // The page links to our privacy policy beside the terms, and gets its address from here.
    const params = privacyUrl() ? { privacyUrl: privacyUrl() } : undefined
    // Asking first waits for the dashboard's answer without showing anything, so what is no longer wanted by then never flashes up.
    sw.getPresentationResult(placement, params)
      .then(() =>
        wanted() ? sw.registerPlacement(placement, params, id) : void end({ handlerId: id }),
      )
      .catch(() => end({ handlerId: id }))
  })
}

const purchaseController: typeof superwallPurchaseController = {
  ...superwallPurchaseController,
  onPurchaseRestore: async () => {
    const failed = await superwallPurchaseController.onPurchaseRestore()
    // Superwall takes a restore for a success only if the status it already holds is active, so it gets the new one first.
    if (!failed)
      await customerInfo()
        .then((info) => SuperwallExpoModule.setSubscriptionStatus(superwallStatus(info)))
        .catch((e) => console.warn('Superwall status sync failed', e))
    return failed
  },
}

/** Keeps Superwall and RevenueCat in step with the signed-in user: identity, entitlements, attributes. */
function SuperwallSync() {
  const { userId, isLoading, profile } = useAuthContext()
  const actions = useSuperwall((s) => ({
    getPresentationResult: s.getPresentationResult,
    registerPlacement: s.registerPlacement,
    dismiss: s.dismiss,
  }))
  useEffect(() => {
    store = actions
    return () => void (store = null)
  }, [actions])
  // useUser() returns new functions every render, and each call updates its store (re-rendering
  // us), so effects must not depend on them or they loop. Read them through a ref.
  const latest = useUser()
  const user = useRef(latest)
  // Declared first, so it runs before the effects below on every commit.
  useEffect(() => {
    user.current = latest
  })

  useEffect(() => {
    if (isLoading) return
    // Supabase user ids are UUIDs, which StoreKit needs for appAccountToken.
    const superwall = userId ? user.current.identify(userId) : user.current.signOut()
    Promise.all([superwall, syncPurchasesUser(userId)]).catch((e) =>
      console.warn('Purchases user sync failed', e),
    )
  }, [userId, isLoading])

  useEffect(
    () =>
      watchCustomerInfo((info) =>
        user.current
          .setSubscriptionStatus(superwallStatus(info))
          .catch((e) => console.warn('Superwall status sync failed', e)),
      ),
    [],
  )

  // Funnel events become `funnel_*` placements. No campaign listens to them, so nothing is ever shown.
  useEffect(() => {
    setFunnelSink((event, props) => {
      SuperwallExpoModule.registerPlacement(`funnel_${event}`, props).catch(() => {})
    })
    return () => setFunnelSink(null)
  }, [])

  const name = profile?.display_name
  useEffect(() => {
    if (name)
      user.current.update({ name }).catch((e) => console.warn('Superwall attributes failed', e))
  }, [name])

  return null
}

export function SuperwallRoot({ children }: { children: ReactNode }) {
  return (
    <CustomPurchaseControllerProvider controller={purchaseController}>
      <SuperwallProvider apiKeys={apiKeys}>
        <SuperwallSync />
        {children}
      </SuperwallProvider>
    </CustomPurchaseControllerProvider>
  )
}
