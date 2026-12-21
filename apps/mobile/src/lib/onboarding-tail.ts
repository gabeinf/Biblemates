/**
 * Steps 13 and 14 happen after the account exists, so the root layout must keep the onboarding screens reachable for a
 * signed-in user while this flag is on. Step 12 (and the (main) entitlement guard) turn it on; the trial turns it off.
 */
import { useSyncExternalStore } from 'react'

let open = false
const listeners = new Set<() => void>()

export const setOnboardingTail = (next: boolean) => {
  if (open === next) return
  open = next
  listeners.forEach((l) => l())
}

export const useOnboardingTail = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => open,
    () => open,
  )
