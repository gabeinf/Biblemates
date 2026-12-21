/**
 * Step order for onboarding, and the pure helpers that move through it.
 * See docs/specs/onboarding.md → "Flow at a glance".
 */
import type { OnboardingDraft, OnboardingStepId } from '@biblemates/shared'

type Path = NonNullable<OnboardingDraft['path']>

const STEPS: readonly OnboardingStepId[] = [1, 2, 3, 4, 5, 6, 7, 8]
// An invite-code link on step 1 swaps the sneak peek for the code; the lesson and the sheep stay.
const JOIN: readonly OnboardingStepId[] = [1, 'join', 3, 4, 5, 6, 7, 8]

/** These steps draw their own header (the sheep's peek, the lesson's × and pips): no back button or progress bar. */
const HEADERLESS: readonly OnboardingStepId[] = [1, 3, 4, 5, 6]

export function stepsFor(path: Path | undefined): readonly OnboardingStepId[] {
  return path === 'join' ? JOIN : STEPS
}

export function stepHref(step: OnboardingStepId): `/onboarding/${string}` {
  return `/onboarding/${step}`
}

/** Reads a route param ('3', 'join') back into a step id, or null if it isn't one. */
export function parseStep(param: string | string[] | undefined): OnboardingStepId | null {
  if (param === 'join') return 'join'
  if (typeof param !== 'string' || !/^\d+$/.test(param)) return null
  const n = Number(param)
  return STEPS.includes(n) ? n : null
}

/** The user's path if `step` is on it; otherwise whichever path has it (a stale draft or a typed URL). */
function pathContaining(step: OnboardingStepId, path: Path | undefined): readonly OnboardingStepId[] {
  const steps = stepsFor(path)
  if (steps.includes(step)) return steps
  return STEPS.includes(step) ? STEPS : JOIN
}

/** The step after `step`, or null at the end of the flow. */
export function nextStep(step: OnboardingStepId, path: Path | undefined): OnboardingStepId | null {
  const steps = pathContaining(step, path)
  return steps[steps.indexOf(step) + 1] ?? null
}

/** The step before `step`, or null at the start of the flow. */
export function prevStep(step: OnboardingStepId, path: Path | undefined): OnboardingStepId | null {
  const steps = pathContaining(step, path)
  const i = steps.indexOf(step)
  return i <= 0 ? null : steps[i - 1]
}

/**
 * Where "back" goes when there's no history to pop (deep link, web reload). Step 1 has no back target.
 */
export function backHref(step: OnboardingStepId, path: Path | undefined): string {
  const prev = prevStep(step, path)
  return prev === null ? stepHref(1) : stepHref(prev)
}

/** Where the lesson's × leaves to: the screen before the lesson (the sneak peek, or the code on the join path). */
export const lessonExitHref = (path: Path | undefined) => backHref(3, path)

export function hasHeader(step: OnboardingStepId): boolean {
  return !HEADERLESS.includes(step)
}

/** Progress as a 0–1 fraction plus a 1-based position along the user's path. */
export function progress(step: OnboardingStepId, path: Path | undefined) {
  const steps = pathContaining(step, path)
  const i = Math.max(0, steps.indexOf(step))
  return { position: i + 1, total: steps.length, fraction: (i + 1) / steps.length }
}
