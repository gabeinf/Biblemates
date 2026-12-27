import type { useRouter } from 'expo-router'
import { clearDraft } from './onboarding-draft'
import { setOnboardingTail } from './onboarding-tail'
import { getWelcome } from './welcome-store'

/** The end of onboarding for a new account: on to the app, where the page before it asks for a subscription first (ProGate). */
export function finishOnboarding(router: Pick<ReturnType<typeof useRouter>, 'replace'>) {
  router.replace(getWelcome()?.lost ? '/circle' : '/today')
  setOnboardingTail(false)
  clearDraft()
}
