/**
 * Step order for onboarding, and the pure helpers that move through it.
 * See docs/specs/onboarding.md → "Flow at a glance".
 */
import type { OnboardingDraft, OnboardingStepId } from '@biblemates/shared'

type Path = OnboardingDraft['path']

// 1 to 8 are shared (the lesson, the sheep, the circle fork); the fork's choice picks the rest.
const SHARED: readonly OnboardingStepId[] = [1, 2, 3, 4, 5, 6, 7, 8]
const CREATE: readonly OnboardingStepId[] = [...SHARED, 9, 10, 12, 13, 14]
const JOIN: readonly OnboardingStepId[] = [...SHARED, 11, 12, 14]

/** These steps have the small round back chevron (steps 1 to 7 and 13 to 14 draw their own chrome or none). */
const BACKABLE: readonly OnboardingStepId[] = [8, 9, 10, 11, 12]

export function stepsFor(path: Path): readonly OnboardingStepId[] {
  return path === 'join' ? JOIN : CREATE
}

export function stepHref(step: OnboardingStepId): `/onboarding/${number}` {
  return `/onboarding/${step}`
}

/** Reads a route param ('3') back into a step id, or null if it isn't one. */
export function parseStep(param: string | string[] | undefined): OnboardingStepId | null {
  if (typeof param !== 'string' || !/^\d+$/.test(param)) return null
  const n = Number(param)
  return CREATE.includes(n) || JOIN.includes(n) ? n : null
}

/** The user's path if `step` is on it; otherwise whichever path has it (a stale draft or a typed URL). */
function pathContaining(step: OnboardingStepId, path: Path): readonly OnboardingStepId[] {
  const steps = stepsFor(path)
  return steps.includes(step) ? steps : step === 11 ? JOIN : CREATE
}

/** The step after `step`, or null at the end of the flow (the trial hands over to the app). */
export function nextStep(step: OnboardingStepId, path: Path): OnboardingStepId | null {
  const steps = pathContaining(step, path)
  return steps[steps.indexOf(step) + 1] ?? null
}

/** The step before `step`, or null at the start of the flow. */
export function prevStep(step: OnboardingStepId, path: Path): OnboardingStepId | null {
  const steps = pathContaining(step, path)
  const i = steps.indexOf(step)
  return i <= 0 ? null : steps[i - 1]
}

/** Where "back" goes when there's no history to pop (deep link, web reload). Step 1 has no back target. */
export function backHref(step: OnboardingStepId, path: Path): string {
  const prev = prevStep(step, path)
  return prev === null ? stepHref(1) : stepHref(prev)
}

/** Where the lesson's × leaves to: the sneak peek. */
export const lessonExitHref = () => stepHref(2)

export const hasBack = (step: OnboardingStepId) => BACKABLE.includes(step)
