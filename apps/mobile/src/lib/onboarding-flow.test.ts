import { describe, expect, it } from '@jest/globals'
import {
  backHref,
  hasHeader,
  lessonExitHref,
  nextStep,
  parseStep,
  prevStep,
  progress,
  stepHref,
  stepsFor,
} from './onboarding-flow'

/** Walks the flow from step 1 by following nextStep, like a user tapping Continue. */
function walk(path: 'solo' | 'join' | undefined) {
  const seen = []
  for (let s: ReturnType<typeof nextStep> = 1; s !== null; s = nextStep(s, path)) seen.push(s)
  return seen
}

describe('onboarding flow', () => {
  it('the default path visits all eight steps in order', () => {
    expect(walk(undefined)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(walk('solo')).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('the join path swaps the sneak peek for the code, then rejoins the lesson', () => {
    expect(walk('join')).toEqual([1, 'join', 3, 4, 5, 6, 7, 8])
  })

  it('goes from the code step to the lesson even before the path is saved', () => {
    expect(nextStep('join', undefined)).toBe(3)
    expect(nextStep('join', 'join')).toBe(3)
  })

  it('prevStep reverses nextStep on both paths', () => {
    for (const path of ['solo', 'join'] as const) {
      const steps = stepsFor(path)
      steps.slice(1).forEach((s, i) => expect(prevStep(s, path)).toBe(steps[i]))
      expect(prevStep(1, path)).toBeNull()
    }
  })

  it('has no step after the sign-up', () => {
    expect(nextStep(8, undefined)).toBeNull()
  })

  it('parses route params into steps', () => {
    expect(parseStep('3')).toBe(3)
    expect(parseStep('join')).toBe('join')
    for (const bad of ['0', '9', '13', '20', 'x', undefined, ['3']]) expect(parseStep(bad)).toBeNull()
    expect(stepHref(7)).toBe('/onboarding/7')
  })

  it('backHref falls back to the previous step, and to step 1 at the start', () => {
    expect(backHref(4, undefined)).toBe('/onboarding/3')
    expect(backHref(3, 'join')).toBe('/onboarding/join')
    expect(backHref(1, undefined)).toBe('/onboarding/1')
  })

  it('the lesson × leaves to the screen before the lesson', () => {
    expect(lessonExitHref(undefined)).toBe('/onboarding/2')
    expect(lessonExitHref('join')).toBe('/onboarding/join')
  })

  it('draws the layout header on 2, 7, 8 and the code step; the sheep screens draw their own', () => {
    for (const s of [2, 7, 8, 'join'] as const) expect(hasHeader(s)).toBe(true)
    for (const s of [1, 3, 4, 5, 6] as const) expect(hasHeader(s)).toBe(false)
  })

  it('progress grows along each path and ends full', () => {
    expect(progress(2, undefined)).toEqual({ position: 2, total: 8, fraction: 0.25 })
    expect(progress(8, undefined).fraction).toBe(1)
    expect(progress('join', 'join')).toEqual({ position: 2, total: 8, fraction: 0.25 })
  })
})
