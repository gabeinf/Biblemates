// Screen test for 8 · Save your progress. Lives outside app/ so expo-router does not bundle it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { getDraft, resetDraftCacheForTests, updateDraft } from '../lib/onboarding-draft'
import { clearWelcome, getWelcome } from '../lib/welcome-store'
import SaveProgress from '../app/(auth)/onboarding/8'

const mockIdToken = jest.fn<(a: any) => Promise<any>>()
const mockRpc = jest.fn<(fn: string, a: any) => Promise<any>>()
const mockApple = jest.fn<() => Promise<any>>()
const mockSignUp = jest.fn<(args: any) => Promise<any>>()
jest.mock('../lib/supabase', () => ({
  supabase: {
    auth: { signUp: (a: any) => mockSignUp(a), setSession: jest.fn(async () => ({ error: null })) },
  },
  createScratchClient: () => ({
    auth: { signInWithIdToken: (a: any) => mockIdToken(a), signOut: jest.fn() },
    rpc: (fn: string, a: any) => mockRpc(fn, a),
  }),
}))
jest.mock('expo-apple-authentication', () => ({
  AppleAuthenticationScope: { EMAIL: 1 },
  signInAsync: () => mockApple(),
}))
const mockPlacement = jest.fn<(a: any) => Promise<void>>()
jest.mock('../lib/superwall', () => ({
  usePlacement: () => ({ registerPlacement: (a: any) => mockPlacement(a) }),
}))
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }))

const NAME = 'What should your circle call you?'
const fillName = (name = 'Ruth') => fireEvent.changeText(screen.getByLabelText(NAME), name)
const fillEmail = async (email = 'a@b.co', password = 'secret1') => {
  await fireEvent.press(screen.getByText('Continue with email'))
  await fireEvent.changeText(screen.getByLabelText('Email'), email)
  await fireEvent.changeText(screen.getByLabelText('Password'), password)
}

beforeEach(() => {
  resetDraftCacheForTests()
  clearWelcome()
  mockSignUp.mockReset()
  mockIdToken
    .mockReset()
    .mockResolvedValue({
      data: { session: { access_token: 'a', refresh_token: 'r' } },
      error: null,
    })
  mockRpc.mockReset().mockResolvedValue({ error: null })
  mockApple.mockReset().mockResolvedValue({ identityToken: 'tok' })
  mockPlacement.mockReset().mockResolvedValue()
})

describe('8 · Save your progress', () => {
  it('asks what the circle should call you, and shows Apple but not Google', async () => {
    await render(<SaveProgress />)
    expect(screen.getByText('Save your progress')).toBeTruthy()
    expect(screen.getByLabelText(NAME)).toBeTruthy()
    expect(screen.getByText('Continue with Apple')).toBeTruthy()
    expect(screen.queryByText('Continue with Google')).toBeNull()
  })

  it('Apple: needs the name first, then signs in, applies a solo account and clears the draft', async () => {
    updateDraft({ seeds: 5 })
    await render(<SaveProgress />)
    await fireEvent.press(screen.getByText('Continue with Apple'))
    expect(await screen.findByText('Tell us what your circle should call you.')).toBeTruthy()
    expect(mockApple).not.toHaveBeenCalled()

    await fillName()
    await fireEvent.press(screen.getByText('Continue with Apple'))
    await waitFor(() => expect(mockRpc).toHaveBeenCalledTimes(1))
    expect(mockIdToken).toHaveBeenCalledWith({ provider: 'apple', token: 'tok' })
    expect(mockRpc.mock.calls[0]).toEqual([
      'complete_onboarding',
      { answers: { path: 'solo' }, display: 'Ruth' },
    ])
    await waitFor(() => expect(getDraft()).toEqual({}))
    expect(getWelcome()).toEqual({ name: 'Ruth' })
  })

  it('Apple: a failed write keeps the draft and shows the error', async () => {
    updateDraft({ seeds: 5 })
    mockRpc.mockResolvedValue({ error: { message: 'boom' } })
    await render(<SaveProgress />)
    await fillName()
    await fireEvent.press(screen.getByText('Continue with Apple'))
    expect(await screen.findByText('boom')).toBeTruthy()
    expect(getDraft().seeds).toBe(5)
    expect(getWelcome()).toBeNull()
  })

  it('signs up solo in one call (display name, no circle), then clears the draft and welcomes the player', async () => {
    updateDraft({ seeds: 5 })
    mockSignUp.mockResolvedValue({ data: { session: null }, error: null })
    await render(<SaveProgress />)
    await fillName('Ruth')
    await fillEmail()
    await fireEvent.press(screen.getByText('Create account'))

    await waitFor(() => expect(mockSignUp).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(mockPlacement).toHaveBeenCalledWith({ placement: 'onboarding_completed' }),
    )
    expect(mockSignUp.mock.calls[0][0]).toEqual({
      email: 'a@b.co',
      password: 'secret1',
      options: { data: { display_name: 'Ruth', onboarding: { path: 'solo' } } },
    })
    await waitFor(() => expect(getDraft()).toEqual({}))
    expect(getWelcome()).toBeNull() // no session yet (email confirmation): nobody to greet on Today
    expect(screen.getByText('Check your inbox.')).toBeTruthy()
  })

  it('with a session already (confirmation off) the player is welcomed on Today', async () => {
    mockSignUp.mockResolvedValue({ data: { session: { access_token: 'a' } }, error: null })
    await render(<SaveProgress />)
    await fillName('Ruth')
    await fillEmail()
    await fireEvent.press(screen.getByText('Create account'))
    await waitFor(() => expect(getWelcome()).toEqual({ name: 'Ruth' }))
  })

  it('stays on the screen with the error, and keeps the draft, when sign-up fails', async () => {
    updateDraft({ seeds: 5 })
    mockSignUp.mockResolvedValue({ data: {}, error: { message: 'User already registered' } })
    await render(<SaveProgress />)
    await fillName()
    await fillEmail()
    await fireEvent.press(screen.getByText('Create account'))

    expect(await screen.findByText('User already registered')).toBeTruthy()
    expect(getDraft().seeds).toBe(5)
    expect(getWelcome()).toBeNull()
  })

  it('validates name, email and password before calling Supabase', async () => {
    await render(<SaveProgress />)
    await fillEmail('nope', '123')
    await fireEvent.press(screen.getByText('Create account'))
    expect(await screen.findByText('Tell us what your circle should call you.')).toBeTruthy()
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    expect(screen.getByText('Use at least 6 characters.')).toBeTruthy()
    expect(mockSignUp).not.toHaveBeenCalled()
  })

  it('joins with a code entered here when none was entered earlier', async () => {
    mockSignUp.mockResolvedValue({ data: { session: null }, error: null })
    await render(<SaveProgress />)
    await fillName()
    await fireEvent.press(screen.getByLabelText('Have an invite code?'))
    await fireEvent.changeText(screen.getByLabelText('Invite code'), 'abc123')
    await fillEmail()
    await fireEvent.press(screen.getByText('Create account'))

    await waitFor(() => expect(mockSignUp).toHaveBeenCalled())
    expect(mockSignUp.mock.calls[0][0].options.data.onboarding).toEqual({
      path: 'join',
      inviteCode: 'ABC123',
    })
  })

  it('a joiner from step 1 keeps the circle: the code goes through and the invite chip is hidden', async () => {
    updateDraft({ path: 'join', inviteCode: 'ABC123' })
    mockSignUp.mockResolvedValue({ data: { session: null }, error: null })
    await render(<SaveProgress />)
    expect(screen.queryByLabelText('Have an invite code?')).toBeNull()
    await fillName()
    await fillEmail()
    await fireEvent.press(screen.getByText('Create account'))
    await waitFor(() => expect(mockSignUp).toHaveBeenCalled())
    expect(mockSignUp.mock.calls[0][0].options.data.onboarding).toEqual({
      path: 'join',
      inviteCode: 'ABC123',
    })
  })

  it('starts from the name already typed in this session', async () => {
    updateDraft({ displayName: 'Ana' })
    await render(<SaveProgress />)
    expect(screen.getByLabelText(NAME).props.value).toBe('Ana')
  })
})
