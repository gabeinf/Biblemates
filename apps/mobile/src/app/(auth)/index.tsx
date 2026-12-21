import { Redirect } from 'expo-router'
import { stepHref } from '../../lib/onboarding-flow'

/** A signed-out user at "/" starts onboarding with the sheep's peek. */
export default function Welcome() {
  return <Redirect href={stepHref(1)} />
}
