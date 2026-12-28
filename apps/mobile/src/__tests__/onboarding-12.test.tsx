// Screen test for 12 · Save your progress. Lives outside app/ so expo-router does not bundle it as a route.
import { CIRCLE_CLOSED, CIRCLE_FULL, CODE_REPLACED } from '../lib/invite-code'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { setMyLook } from '../lib/look-store'
import { DEFAULT_LOOK } from '../lib/sheepLook'
import { getDraft, resetDraftCacheForTests, updateDraft } from '../lib/onboarding-draft'
import { NO_ANSWER } from '../lib/time-limit'
import { clearWelcome, getWelcome } from '../lib/welcome-store'
import SaveProgress from '../app/(auth)/onboarding/12'

const mockIdToken = jest.fn<(a: any) => Promise<any>>()
const mockRpc = jest.fn<(fn: string, a: any) => Promise<any>>()
const mockApple = jest.fn<() => Promise<any>>()
const mockSignUp = jest.fn<(args: any) => Promise<any>>()
const mockSignIn = jest.fn<(args: any) => Promise<any>>()
const mockReplace = jest.fn()
const mockCircle = jest.fn<() => Promise<object | null>>()
const mockPreview = jest.fn<() => Promise<object | null>>()
jest.mock('../services/circles', () => ({
  getMyCircle: () => mockCircle(),
  previewCircle: () => mockPreview(),
}))
jest.mock('../lib/supabase', () => ({
  storedUserId: () => 'u1',
  supabase: {
    auth: {
      signUp: (a: any) => mockSignUp(a),
      signInWithPassword: (a: any) => mockSignIn(a),
      setSession: jest.fn(async () => ({ error: null })),
    },
  },
  createScratchClient: () => ({
    auth: { signInWithIdToken: (a: any) => mockIdToken(a), signOut: jest.fn() },
    from: () => ({
      select: () => ({ eq: () => ({ limit: async () => ({ data: [], error: null }) }) }),
    }),
    rpc: (fn: string, a: any) => mockRpc(fn, a),
  }),
}))
jest.mock('expo-apple-authentication', () => ({
  AppleAuthenticationScope: { EMAIL: 1 },
  signInAsync: () => mockApple(),
}))
const mockFinish = jest.fn<() => Promise<void>>()
jest.mock('../lib/finish-onboarding', () => ({ finishOnboarding: () => mockFinish() }))
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, back: jest.fn(), canGoBack: () => true }),
  usePathname: () => '/onboarding/12',
}))
let mockTail = false
jest.mock('../lib/onboarding-tail', () => ({
  setOnboardingTail: (v: boolean) => void (mockTail = v),
}))

const NAME = 'What should your circle call you?'
const fillEmail = async (email = 'a@b.co', password = 'secret1') => {
  await fireEvent.changeText(screen.getByLabelText('Email'), email)
  await fireEvent.changeText(screen.getByLabelText('Password'), password)
}
const openEmail = () => fireEvent.press(screen.getByText('Continue with email'))

beforeEach(() => {
  resetDraftCacheForTests()
  clearWelcome()
  mockTail = false
  setMyLook({ ...DEFAULT_LOOK, name: 'Pip' })
  mockSignUp.mockReset()
  mockSignIn.mockReset()
  mockReplace.mockReset()
  mockCircle.mockReset().mockResolvedValue({ id: 'c1' })
  mockPreview.mockReset().mockResolvedValue({ name: 'Sunday Crew', members: 6 })
  mockIdToken.mockReset().mockResolvedValue({
    data: { session: { access_token: 'a', refresh_token: 'r', user: { id: 'u1' } } },
    error: null,
  })
  mockRpc.mockReset().mockResolvedValue({ error: null })
  mockApple.mockReset().mockResolvedValue({ identityToken: 'tok' })
  mockFinish.mockReset().mockResolvedValue()
})

describe('12 · Save your progress', () => {
  it('shows the circle, Apple and email, and no Google (it is not configured)', async () => {
    updateDraft({
      path: 'create',
      circleName: 'The Sunday Crew',
      friends: [
        { id: '1', name: 'Ruth' },
        { id: '2', name: 'Sam' },
        { id: '3', name: 'Lea' },
      ],
    })
    await render(<SaveProgress />)
    expect(screen.getByText('Save your progress')).toBeTruthy()
    expect(screen.getByText(/The Sunday Crew/)).toBeTruthy()
    expect(screen.getByText(/3 friends/)).toBeTruthy()
    expect(screen.getByText('Continue with Apple')).toBeTruthy()
    expect(screen.getByText('Continue with email')).toBeTruthy()
    expect(screen.queryByText('Continue with Google')).toBeNull()
    expect(screen.getByText('Log in')).toBeTruthy()
  })

  it('a joiner sees "Joining <circle>"', async () => {
    updateDraft({ path: 'join', inviteCode: 'ABC123', circleName: 'Sunday Crew' })
    await render(<SaveProgress />)
    expect(screen.getByText(/Joining/)).toBeTruthy()
    expect(screen.getByText('Sunday Crew')).toBeTruthy()
  })

  it('email: validates the name, the email and the password before calling Supabase', async () => {
    updateDraft({ path: 'create', circleName: 'The Flock' })
    await render(<SaveProgress />)
    await openEmail()
    await fireEvent.press(screen.getByTestId('submit'))
    expect(await screen.findByText('Tell us what your circle should call you.')).toBeTruthy()
    await fireEvent.changeText(screen.getByLabelText(NAME), 'Ruth')
    await fireEvent.press(screen.getByTestId('submit'))
    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy()
    await fillEmail('a@b.co', '123')
    await fireEvent.press(screen.getByTestId('submit'))
    expect(await screen.findByText(/at least 6 characters/)).toBeTruthy()
    // beside the button: under the fields it is off a small screen
    expect(within(screen.getByTestId('onboarding-footer')).getByText(/at least 6/)).toBeTruthy()
    expect(mockSignUp).not.toHaveBeenCalled()
  })

  it('create: signs up in one call with the circle and the sheep, then goes to send the invites (13)', async () => {
    updateDraft({ path: 'create', circleName: 'The Sunday Crew', daysPerWeek: 7 })
    mockSignUp.mockResolvedValue({ data: { session: { access_token: 'a' } }, error: null })
    await render(<SaveProgress />)
    await openEmail()
    await fireEvent.changeText(screen.getByLabelText(NAME), 'Ruth')
    await fillEmail()
    await fireEvent.press(screen.getByTestId('submit'))

    await waitFor(() => expect(mockSignUp).toHaveBeenCalledTimes(1))
    expect(mockSignUp.mock.calls[0][0]).toEqual({
      email: 'a@b.co',
      password: 'secret1',
      options: {
        data: {
          display_name: 'Ruth',
          onboarding: {
            path: 'create',
            circleName: 'The Sunday Crew',
            daysPerWeek: 7,
            look: { ...DEFAULT_LOOK, name: 'Pip' },
          },
        },
      },
    })
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/onboarding/13'))
    expect(mockTail).toBe(true) // the auth screens stay reachable once signed in
    expect(mockFinish).not.toHaveBeenCalled() // the paywall comes after the invites
    expect(getWelcome()).toEqual({ name: 'Ruth' })
    expect(getDraft().circleName).toBe('The Sunday Crew') // 13 still needs it
  })

  it('join: ends onboarding here, skipping the invites', async () => {
    updateDraft({ path: 'join', inviteCode: 'ABC123', circleName: 'Sunday Crew' })
    mockSignUp.mockResolvedValue({ data: { session: { access_token: 'a' } }, error: null })
    await render(<SaveProgress />)
    await openEmail()
    await fireEvent.changeText(screen.getByLabelText(NAME), 'Ruth')
    await fillEmail()
    await fireEvent.press(screen.getByTestId('submit'))
    await waitFor(() => expect(mockFinish).toHaveBeenCalledTimes(1))
    expect(mockReplace).not.toHaveBeenCalled()
    expect(mockSignUp.mock.calls[0][0].options.data.onboarding).toEqual(
      expect.objectContaining({ path: 'join', inviteCode: 'ABC123' }),
    )
  })

  it.each([
    [
      'the last seat went meanwhile',
      () => Promise.resolve(null),
      { name: 'Ruth', lost: CIRCLE_FULL },
    ],
    ['the look at the circle failed', () => Promise.reject(new Error('x')), { name: 'Ruth' }],
    ['they are in', () => Promise.resolve({ id: 'c1' }), { name: 'Ruth' }],
  ])('join, and %s: the account is made and the app opens', async (_n, circle, welcome) => {
    updateDraft({ path: 'join', inviteCode: 'ABC123', circleName: 'Sunday Crew' })
    mockCircle.mockImplementation(circle)
    mockSignUp.mockResolvedValue({ data: { session: { access_token: 'a' } }, error: null })
    await render(<SaveProgress />)
    await openEmail()
    await fireEvent.changeText(screen.getByLabelText(NAME), 'Ruth')
    await fillEmail()
    await fireEvent.press(screen.getByTestId('submit'))
    await waitFor(() => expect(mockFinish).toHaveBeenCalledTimes(1))
    expect(mockReplace).not.toHaveBeenCalled()
    expect(getWelcome()).toEqual(welcome)
  })

  it.each([
    ['the circle closed', CIRCLE_CLOSED, CIRCLE_CLOSED],
    ['the code was replaced', CODE_REPLACED, CODE_REPLACED],
    ['nobody can say why', 'x', CIRCLE_FULL],
  ])(
    'join, and %s meanwhile: the account is made, and the Circle tab says why',
    async (_n, says, lost) => {
      updateDraft({ path: 'join', inviteCode: 'ABC123', circleName: 'Sunday Crew' })
      mockCircle.mockResolvedValue(null)
      mockPreview.mockRejectedValue(new Error(says))
      mockSignUp.mockResolvedValue({ data: { session: { access_token: 'a' } }, error: null })
      await render(<SaveProgress />)
      await openEmail()
      await fireEvent.changeText(screen.getByLabelText(NAME), 'Ruth')
      await fillEmail()
      await fireEvent.press(screen.getByTestId('submit'))
      await waitFor(() => expect(mockFinish).toHaveBeenCalledTimes(1))
    expect(mockReplace).not.toHaveBeenCalled()
      expect(getWelcome()).toEqual({ name: 'Ruth', lost })
    },
  )

  it('stays on the screen with the error, and keeps the draft, when sign-up fails', async () => {
    updateDraft({ path: 'create', circleName: 'The Flock' })
    mockSignUp.mockResolvedValue({
      data: { session: null },
      error: { message: 'User already registered' },
    })
    await render(<SaveProgress />)
    await openEmail()
    await fireEvent.changeText(screen.getByLabelText(NAME), 'Ruth')
    await fillEmail()
    await fireEvent.press(screen.getByTestId('submit'))
    expect(await screen.findByText('You already have an account.')).toBeTruthy()
    expect(mockReplace).not.toHaveBeenCalled()
    expect(getDraft().circleName).toBe('The Flock')
    expect(mockTail).toBe(false)
    await fireEvent.press(screen.getByTestId('taken-log-in'))
    expect(screen.getByText('Welcome back')).toBeTruthy()
  })

  it('goes on when the account was made and only the answer was lost', async () => {
    updateDraft({ path: 'create', circleName: 'The Flock' })
    mockSignUp
      .mockResolvedValueOnce({ data: { session: null }, error: { message: NO_ANSWER } })
      .mockResolvedValueOnce({
        data: { session: null },
        error: { message: 'User already registered' },
      })
    mockSignIn.mockResolvedValue({ data: { session: { access_token: 'a' } }, error: null })
    await render(<SaveProgress />)
    await openEmail()
    await fireEvent.changeText(screen.getByLabelText(NAME), 'Ruth')
    await fillEmail()
    await fireEvent.press(screen.getByTestId('submit'))
    expect(await screen.findByText(NO_ANSWER)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('submit'))
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/onboarding/13'))
    expect(mockSignIn).toHaveBeenCalledWith({ email: 'a@b.co', password: 'secret1' })
    expect(getWelcome()).toEqual({ name: 'Ruth' })
  })

  it('another email that has an account already is not signed in to', async () => {
    updateDraft({ path: 'create', circleName: 'The Flock' })
    mockSignUp
      .mockResolvedValueOnce({ data: { session: null }, error: { message: NO_ANSWER } })
      .mockResolvedValueOnce({
        data: { session: null },
        error: { message: 'User already registered' },
      })
    await render(<SaveProgress />)
    await openEmail()
    await fireEvent.changeText(screen.getByLabelText(NAME), 'Ruth')
    await fillEmail()
    await fireEvent.press(screen.getByTestId('submit'))
    expect(await screen.findByText(NO_ANSWER)).toBeTruthy()
    await fireEvent.changeText(screen.getByLabelText('Email'), 'old@b.co')
    await fireEvent.press(screen.getByTestId('submit'))
    expect(await screen.findByText('You already have an account.')).toBeTruthy()
    expect(mockSignIn).not.toHaveBeenCalled()
  })

  it('with email confirmation on (no session yet) asks the player to check their inbox', async () => {
    updateDraft({ path: 'create', circleName: 'The Flock' })
    mockSignUp.mockResolvedValue({ data: { session: null }, error: null })
    await render(<SaveProgress />)
    await openEmail()
    await fireEvent.changeText(screen.getByLabelText(NAME), 'Ruth')
    await fillEmail()
    await fireEvent.press(screen.getByTestId('submit'))
    expect(await screen.findByText('Check your inbox')).toBeTruthy()
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('log in: an existing account skips the draft write and is welcomed back', async () => {
    updateDraft({ path: 'create', circleName: 'The Flock' })
    mockSignIn.mockResolvedValue({ data: {}, error: null })
    await render(<SaveProgress />)
    await fireEvent.press(screen.getByTestId('log-in'))
    expect(screen.queryByLabelText(NAME)).toBeNull()
    await fillEmail('a@b.co', 'secret1')
    await fireEvent.press(screen.getByTestId('submit'))
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/welcome-back'))
    expect(mockFinish).not.toHaveBeenCalled() // straight in, no paywall
    expect(mockSignIn).toHaveBeenCalledWith({ email: 'a@b.co', password: 'secret1' })
    expect(mockSignUp).not.toHaveBeenCalled()
    expect(mockRpc).not.toHaveBeenCalled()
  })

  it('log in: a wrong password stays here with the error', async () => {
    mockSignIn.mockResolvedValue({ data: {}, error: { message: 'Invalid login credentials' } })
    await render(<SaveProgress />)
    await fireEvent.press(screen.getByTestId('log-in'))
    await fillEmail()
    await fireEvent.press(screen.getByTestId('submit'))
    expect(await screen.findByText('Invalid login credentials')).toBeTruthy()
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('Apple: applies the circle in one write, then goes to send the invites', async () => {
    updateDraft({ path: 'create', circleName: 'The Sunday Crew', daysPerWeek: 3 })
    await render(<SaveProgress />)
    await fireEvent.press(screen.getByText('Continue with Apple'))
    await waitFor(() => expect(mockRpc).toHaveBeenCalledTimes(1))
    expect(mockIdToken).toHaveBeenCalledWith({ provider: 'apple', token: 'tok' })
    expect(mockRpc.mock.calls[0]).toEqual([
      'complete_onboarding',
      {
        answers: {
          path: 'create',
          circleName: 'The Sunday Crew',
          daysPerWeek: 3,
          look: { ...DEFAULT_LOOK, name: 'Pip' },
        },
        display: 'Pip',
      },
    ])
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/onboarding/13'))
  })

  it('Apple: a failed write keeps the draft and shows the error', async () => {
    updateDraft({ path: 'create', circleName: 'The Flock' })
    mockRpc.mockResolvedValue({ error: { message: 'boom' } })
    await render(<SaveProgress />)
    await fireEvent.press(screen.getByText('Continue with Apple'))
    expect(await screen.findByText('boom')).toBeTruthy()
    expect(getDraft().circleName).toBe('The Flock')
    expect(mockReplace).not.toHaveBeenCalled()
    expect(getWelcome()).toBeNull()
  })
})
