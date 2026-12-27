import { describe, expect, it } from '@jest/globals'
import {
  backHref,
  hasBack,
  lessonExitHref,
  nextStep,
  parseStep,
  prevStep,
  stepHref,
  stepsFor,
} from './onboarding-flow'

/** Walks the flow from step 1 by following nextStep, like a user tapping Continue. */
function walk(path: 'create' | 'join' | undefined) {
  const seen = []
  for (let s: ReturnType<typeof nextStep> = 1; s !== null; s = nextStep(s, path)) seen.push(s)
  return seen
}

describe('onboarding flow', () => {
  it('the create path is 1 to 8, then name, invite, save, send', () => {
    expect(walk('create')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13])
    expect(walk(undefined)).toEqual(walk('create'))
  })

  it('the join path swaps the circle steps for the code, and skips the invites', () => {
    expect(walk('join')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 11, 12])
  })

  it('the fork (8) picks the next step from the path it just chose', () => {
    expect(nextStep(8, 'create')).toBe(9)
    expect(nextStep(8, 'join')).toBe(11)
  })

  it('the invites end the create path, the account ends the join path', () => {
    expect(nextStep(13, 'create')).toBeNull()
    expect(nextStep(12, 'join')).toBeNull()
  })

  it('a step off the path (a stale draft, a typed URL) falls back to the path that has it', () => {
    expect(nextStep(9, 'join')).toBe(10)
    expect(nextStep(11, 'create')).toBe(12)
    expect(prevStep(12, 'join')).toBe(11)
    expect(prevStep(12, 'create')).toBe(10)
  })

  it('every step has a route', () => {
    for (const path of ['create', 'join'] as const)
      for (const s of stepsFor(path)) expect(stepHref(s)).toBe(`/onboarding/${s}`)
  })

  it('reads a route param back into a step', () => {
    expect(parseStep('3')).toBe(3)
    expect(parseStep('13')).toBe(13)
    expect(parseStep('14')).toBeNull() // the old trial screen
    expect(parseStep('join')).toBeNull()
    expect(parseStep(undefined)).toBeNull()
  })

  it('back goes to the step before, and the lesson’s × to the sneak peek', () => {
    expect(prevStep(1, 'create')).toBeNull()
    expect(backHref(8, 'create')).toBe('/onboarding/7')
    expect(backHref(9, 'create')).toBe('/onboarding/8')
    expect(backHref(11, 'join')).toBe('/onboarding/8')
    expect(backHref(12, 'join')).toBe('/onboarding/11')
    expect(backHref(1, 'create')).toBe('/onboarding/1')
    expect(lessonExitHref()).toBe('/onboarding/2')
  })

  it('only steps 8 to 12 have the back chevron', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].filter((s) => hasBack(s))).toEqual([
      8, 9, 10, 11, 12,
    ])
  })
})
