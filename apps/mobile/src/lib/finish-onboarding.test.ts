import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { renderHook } from '@testing-library/react-native'
import { finishOnboarding } from './finish-onboarding'
import { getDraft, updateDraft } from './onboarding-draft'
import { setOnboardingTail, useOnboardingTail } from './onboarding-tail'
import { clearWelcome, setWelcome } from './welcome-store'

beforeEach(clearWelcome)

describe('finishOnboarding', () => {
  it.each([
    [undefined, '/today'],
    ['The circle is full', '/circle'],
  ])('leaves onboarding for good (lost seat: %s)', async (lost, to) => {
    updateDraft({ circleName: 'The Flock' })
    setOnboardingTail(true)
    setWelcome('Ruth', lost)
    const replace = jest.fn()
    finishOnboarding({ replace })
    expect(replace.mock.calls).toEqual([[to]])
    const { result } = await renderHook(() => useOnboardingTail())
    expect(result.current).toBe(false)
    expect(getDraft()).toEqual({})
  })
})
