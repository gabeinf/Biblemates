/**
 * RevenueCat wrapper: it makes the purchases Superwall's paywall asks for. The SDK is loaded lazily and only when a public API
 * key exists, so a build without keys (CI, screenshots, web) never touches it and the app is unaffected.
 * A sandbox purchase (TestFlight) counts like any other. Who may use the app is decided in pro.ts.
 */
import { AppState, Linking } from 'react-native'
import type { CustomerInfo } from 'react-native-purchases'
// Type-only: expo-superwall's native module can't load on web, so never import its values here.
import type { CustomPurchaseControllerContext, SubscriptionStatus } from 'expo-superwall'

// Read the literal names so Expo inlines them at build time.
const apiKey = () => process.env.EXPO_PUBLIC_REVENUECAT_API_KEY
/** Apple's standard subscription terms; override with EXPO_PUBLIC_TERMS_URL. */
export const termsUrl = () =>
  process.env.EXPO_PUBLIC_TERMS_URL ||
  'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'
/** No default: it is our own policy, and without it the links to it are left out. */
export const privacyUrl = () => process.env.EXPO_PUBLIC_PRIVACY_URL || null

/** Without a key (CI, web, some development builds) nothing can be bought and the app is open. */
export const purchasesConfigured = () => !!apiKey()
const enabled = purchasesConfigured

let configured = false
function sdk() {
  // Lazy require: nothing loads unless a key is set.
  const Purchases = (require('react-native-purchases') as typeof import('react-native-purchases'))
    .default
  if (!configured) {
    Purchases.configure({ apiKey: apiKey()! })
    configured = true
  }
  return Purchases
}

/** Who is signed in to the app: every question and purchase below is theirs. */
let signedIn: string | null = null
export const playsAs = (userId: string | null) => {
  signedIn = userId
}

/** The SDK, on the account of whoever is signed in: a sign-in that did not reach the store (offline) is made up for first. */
async function account() {
  const Purchases = sdk()
  if (signedIn && (await Purchases.getAppUserID()) !== signedIn) await Purchases.logIn(signedIn)
  return Purchases
}

// An introductory discount is not necessarily free. Verify both the offer and this account.
export async function hasFreeTrial(): Promise<boolean> {
  if (!enabled()) return false
  try {
    const purchases = await account()
    const ids = ['com.gabeinf.biblemates.pro.annual', 'com.gabeinf.biblemates.pro.family.annual']
    const products = await purchases.getProducts(ids, purchases.PRODUCT_CATEGORY.SUBSCRIPTION)
    const free = products.filter((p) => p.introPrice?.price === 0 && p.currencyCode === 'USD')
    if (!free.length) return false
    const eligible = await purchases.checkTrialOrIntroductoryPriceEligibility(
      free.map((p) => p.identifier),
    )
    return free.some(
      (p) =>
        eligible[p.identifier]?.status ===
        purchases.INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE,
    )
  } catch {
    return false
  }
}

/**
 * What the signed-in player has. The phone's own copy can say "active" for days after the end, and know nothing of a gift or of what was
 * bought elsewhere: only an "active" whose end is still ahead is taken from it. `fresh` asks the store in any case. Rejects when the store is out of reach, or somebody else signed in meanwhile.
 */
export async function customerInfo(fresh = false): Promise<CustomerInfo | null> {
  if (!enabled()) return null
  const who = signedIn
  const Purchases = await account()
  if (fresh) await Purchases.invalidateCustomerInfoCache()
  let info = await Purchases.getCustomerInfo()
  const sure = Object.values(info.entitlements.active).some(
    (e) => (e.expirationDateMillis ?? Infinity) > Date.now(),
  )
  if (!sure && !fresh) {
    await Purchases.invalidateCustomerInfoCache()
    info = await Purchases.getCustomerInfo()
  }
  if (who !== signedIn) throw new Error('Somebody else is signed in now')
  return info
}

const hasPro = (info: CustomerInfo | null) =>
  Object.keys(info?.entitlements.active ?? {}).length > 0

/** True when the restore found an active subscription; false (without touching the SDK) when unconfigured. */
export async function restore(): Promise<boolean> {
  if (!enabled()) return false
  return hasPro(await (await account()).restorePurchases())
}

/** Apple's own page for a subscription: change it or end it. It works for a sandbox one too, which the App Store's page does not. */
export async function manageSubscription() {
  try {
    await sdk().showManageSubscriptions()
  } catch {
    await Linking.openURL('https://apps.apple.com/account/subscriptions').catch(() => {})
  }
}

// --- Superwall bridge: Superwall shows the paywall, RevenueCat stays the source of truth. ---

/** What Superwall needs to know about the user's entitlements (null = unknown/none → free). */
export function superwallStatus(info: CustomerInfo | null): SubscriptionStatus {
  const ids = Object.keys(info?.entitlements.active ?? {})
  return ids.length
    ? { status: 'ACTIVE', entitlements: ids.map((id) => ({ id, type: 'SERVICE_LEVEL' as const })) }
    : { status: 'INACTIVE' }
}

/**
 * Superwall asks, RevenueCat buys.
 * shortcut: subscriptions only (no one-time products) and no Android plan replacement,
 * add both here if a paywall ever sells them.
 */
export const superwallPurchaseController: CustomPurchaseControllerContext = {
  onPurchase: async (params) => {
    if (!enabled()) return { type: 'failed', error: 'Purchases are not configured' }
    try {
      const Purchases = await account()
      const products = await Purchases.getProducts(
        [params.productId],
        Purchases.PRODUCT_CATEGORY.SUBSCRIPTION,
      )
      const product = products.find(
        (p) =>
          p.identifier === params.productId ||
          (params.platform === 'android' &&
            p.identifier === `${params.productId}:${params.basePlanId}`),
      )
      if (!product) return { type: 'failed', error: 'Product not found' }

      if (params.platform === 'android') {
        // Buy exactly the offer the paywall chose; never let RevenueCat pick its default.
        const id = params.offerId ? `${params.basePlanId}:${params.offerId}` : params.basePlanId
        const option = product.subscriptionOptions?.find((o) => o.id === id)
        if (!option) return { type: 'failed', error: 'Subscription option not found' }
        await Purchases.purchaseSubscriptionOption(option)
      } else {
        await Purchases.purchaseStoreProduct(product)
      }
    } catch (e) {
      const err = e as { code?: string; userCancelled?: boolean; message?: string }
      if (err.userCancelled) return { type: 'cancelled' }
      if (err.code === sdk().PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return { type: 'pending' }
      return { type: 'failed', error: err.message }
    }
  },
  onPurchaseRestore: async () => {
    if (!enabled()) return { type: 'failed', error: 'Purchases are not configured' }
    try {
      await (await account()).restorePurchases()
    } catch (e) {
      return { type: 'failed', error: (e as Error).message }
    }
  },
}

/** Ties purchases to the signed-in user (null = signed out) so they follow the account across devices. */
export async function syncPurchasesUser(userId: string | null) {
  playsAs(userId)
  if (!enabled()) return
  const Purchases = sdk()
  if (userId) await Purchases.logIn(userId)
  // logOut() throws while the user is already anonymous.
  else if (!(await Purchases.isAnonymous())) await Purchases.logOut()
}

/**
 * Calls back with the current customer info, again on every change and when the app comes back to the front; `silent` when the store
 * cannot be asked. Returns the unsubscribe function.
 */
export function watchCustomerInfo(
  listener: (info: CustomerInfo | null) => void,
  silent: () => void = () => {},
) {
  if (!enabled()) {
    listener(null)
    return () => {}
  }
  let live = true
  const ask = () =>
    customerInfo().then(
      (info) => live && listener(info),
      (e) => {
        console.warn('RevenueCat customer info unavailable', e)
        if (live) silent()
      },
    )
  void ask()
  const Purchases = sdk()
  // The change itself may be somebody else's (a sign-in or -out on its way), so it is only a reason to ask.
  const changed = () => void ask()
  Purchases.addCustomerInfoUpdateListener(changed)
  const back = AppState.addEventListener('change', (s) => s === 'active' && changed())
  return () => {
    live = false
    Purchases.removeCustomerInfoUpdateListener(changed)
    back.remove()
  }
}
