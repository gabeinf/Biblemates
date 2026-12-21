import { describe, expect, it, jest } from '@jest/globals'
import { OnboardingDraftSchema } from '@biblemates/shared'
import { onboardingPayload, signInWithAppleToken, signUpErrorMessage } from './onboarding-signup'

const draft = OnboardingDraftSchema.parse({
  path: 'solo',
  displayName: 'Ana',
  inviteCode: 'ABC123',
  seeds: 5,
})

describe('onboardingPayload', () => {
  it('starts a solo account with no circle', () => {
    expect(onboardingPayload(draft)).toEqual({ path: 'solo' })
    expect(onboardingPayload({ seeds: 5 })).toEqual({ path: 'solo' })
  })

  it('sends only the invite code when joining', () => {
    expect(onboardingPayload({ ...draft, path: 'join' })).toEqual({
      path: 'join',
      inviteCode: 'ABC123',
    })
  })
})

describe('signUpErrorMessage', () => {
  it('explains a rejected invite code when joining', () => {
    expect(signUpErrorMessage('Database error saving new user', true)).toMatch(/invite code/)
  })

  it('passes other errors through', () => {
    expect(signUpErrorMessage('Database error saving new user', false)).toBe(
      'Database error saving new user',
    )
    expect(signUpErrorMessage('User already registered', true)).toBe('User already registered')
  })
})

describe('signInWithAppleToken', () => {
  const session = { access_token: 'a', refresh_token: 'r' }
  const make = (rpcError: { message: string } | null) => ({
    scratch: {
      auth: {
        signInWithIdToken: jest.fn(async () => ({ data: { session }, error: null })),
        signOut: jest.fn(async () => ({})),
      },
      rpc: jest.fn(async (_fn: string, _args: unknown) => ({ error: rpcError })),
    },
    main: { auth: { setSession: jest.fn(async (_s: unknown) => ({ error: null })) } },
  })

  it('applies the draft in one write, then hands the session to the app', async () => {
    const c = make(null)
    expect(await signInWithAppleToken(c, 'tok', draft)).toBeNull()
    expect(c.scratch.rpc).toHaveBeenCalledTimes(1)
    expect(c.scratch.rpc).toHaveBeenCalledWith('complete_onboarding', {
      answers: onboardingPayload(draft),
      display: 'Ana',
    })
    expect(c.main.auth.setSession).toHaveBeenCalledWith(session)
  })

  it('never signs the app in when the write fails', async () => {
    const c = make({ message: 'Database error' })
    expect(await signInWithAppleToken(c, 'tok', { ...draft, path: 'join' })).toMatch(/invite code/)
    expect(c.main.auth.setSession).not.toHaveBeenCalled()
  })
})
