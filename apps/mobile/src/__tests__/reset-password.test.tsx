// Forgot password, with the real Supabase client and only the network faked.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import SaveProgress from '../app/(auth)/onboarding/12'
import ResetPassword from '../app/(auth)/reset-password'
import SignIn from '../app/(auth)/sign-in'
import { storedUserId, supabase } from '../lib/supabase'

jest.mock('expo-sqlite/localStorage/install', () => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://abc.example.co'
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'public-key'
  const m = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    },
  })
  return {}
})
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('expo-apple-authentication', () => ({
  AppleAuthenticationButtonType: {},
  AppleAuthenticationButtonStyle: {},
  AppleAuthenticationButton: () => null,
}))
const mockReplace = jest.fn()
const mockNavigate = jest.fn()
const mockBack = jest.fn()
let mockBehind = true
jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: mockReplace,
    navigate: mockNavigate,
    back: mockBack,
    canGoBack: () => mockBehind,
  }),
  usePathname: () => '/reset-password',
  useLocalSearchParams: () => ({ email: 'a@b.co' }),
}))
jest.mock('../lib/superwall', () => ({
  usePlacement: () => ({ registerPlacement: async () => undefined }),
}))

/** What the server answers instead of doing it: [status, error code], or 'down'. */
type Refusal = [number, string] | 'down' | null
let refuse: Record<'recover' | 'verify' | 'user', Refusal>
let providers: string[]
let asked: string[]

const b64 = (o: object) =>
  btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
const user = () => ({
  id: 'u1',
  aud: 'authenticated',
  email: 'a@b.co',
  app_metadata: { providers },
})
const session = () => {
  const exp = Math.floor(Date.now() / 1000) + 3600
  return {
    access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: 'u1', exp })}.c2ln`,
    refresh_token: 'r',
    expires_in: 3600,
    expires_at: exp,
    token_type: 'bearer',
    user: user(),
  }
}
const answer = (body: unknown, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const what = new URL(String(input)).pathname.split('/').pop()!
  if (what === 'logout') return answer(null, 204)
  if (what === 'user' && init?.method !== 'PUT') return answer(user())
  const body = JSON.parse(String(init?.body ?? '{}'))
  asked.push([what, body.email ?? body.password, body.token].filter(Boolean).join(' '))
  const no = refuse[what as keyof typeof refuse]
  if (no === 'down') throw new TypeError('Network request failed')
  if (no) return answer({ code: no[1], error_code: no[1], msg: `server words: ${no[1]}` }, no[0])
  return answer(what === 'verify' ? session() : what === 'user' ? user() : {})
}) as typeof fetch

const press = () => fireEvent.press(screen.getByTestId('submit'))
const toCode = async () => {
  await render(<ResetPassword />)
  await press()
  await screen.findByText('Check your email')
}
const enter = async (code: string) => {
  await fireEvent.changeText(screen.getByLabelText('6-digit code'), code)
  await press()
}
const toPassword = async () => {
  await toCode()
  await enter('123456')
  await screen.findByText('Choose a new password')
}
const choose = async (password: string) => {
  await fireEvent.changeText(screen.getByLabelText('New password'), password)
  await press()
}
const BAD_CODE = 'That code is wrong or no longer works. Check it, or ask for a new one.'

beforeEach(async () => {
  await supabase.auth.signOut({ scope: 'local' })
  jest.clearAllMocks()
  refuse = { recover: null, verify: null, user: null }
  providers = ['email']
  asked = []
  mockBehind = true
})

it('email, code, new password, signed in; and not a moment before the password is saved', async () => {
  await toPassword()
  expect(storedUserId()).toBeNull()
  await choose('secret2')
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/welcome-back'))
  expect(storedUserId()).toBe('u1')
  expect(asked).toEqual(['recover a@b.co', 'verify a@b.co 123456', 'user secret2'])
})

describe('the email', () => {
  it('has to be one', async () => {
    await render(<ResetPassword />)
    await fireEvent.changeText(screen.getByLabelText('Email'), 'nobody')
    await press()
    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy()
    expect(asked).toEqual([])
  })

  it('gets the same answer when the server refuses it for a reason only an account has', async () => {
    for (const no of [
      null,
      [429, 'over_email_send_rate_limit'],
      [500, 'unexpected_failure'],
    ] as Refusal[]) {
      refuse.recover = no
      const view = await render(<ResetPassword />)
      await press()
      expect(
        await screen.findByText(
          'If a@b.co has an account, a 6-digit code is on its way. You can read it on any device.',
        ),
      ).toBeTruthy()
      expect(screen.queryByText(/server words/)).toBeNull()
      await view.unmount()
    }
  })

  it('without a connection, or after too many tries, says that and stays; then it works', async () => {
    refuse.recover = 'down'
    await render(<ResetPassword />)
    await press()
    expect(await screen.findByText('No connection. Check it and try again.')).toBeTruthy()
    refuse.recover = [429, 'over_request_rate_limit']
    await press()
    expect(
      await screen.findByText('Too many tries. Wait a few minutes, then try again.'),
    ).toBeTruthy()
    refuse.recover = null
    await press()
    expect(await screen.findByText('Check your email')).toBeTruthy()
  })
})

describe('the code', () => {
  it('has six digits', async () => {
    await toCode()
    await enter('12 34')
    expect(await screen.findByText('Enter the 6 digits from the email.')).toBeTruthy()
    expect(asked).toHaveLength(1)
  })

  it('wrong, old or used: the same words, and another try is possible', async () => {
    await toCode()
    refuse.verify = [403, 'otp_expired']
    await enter('000000')
    expect(await screen.findByText(BAD_CODE)).toBeTruthy()
    refuse.verify = [429, 'over_request_rate_limit']
    await press()
    expect(
      await screen.findByText('Too many tries. Wait a few minutes, then try again.'),
    ).toBeTruthy()
    refuse.verify = 'down'
    await press()
    expect(await screen.findByText('No connection. Check it and try again.')).toBeTruthy()
    refuse.verify = null
    await enter('123456')
    expect(await screen.findByText('Choose a new password')).toBeTruthy()
  })

  it('can be sent again, but not within a minute', async () => {
    await toCode()
    await fireEvent.press(screen.getByTestId('resend'))
    expect(await screen.findByText('Wait a minute before you ask for another code.')).toBeTruthy()
    const now = Date.now()
    const clock = jest.spyOn(Date, 'now').mockImplementation(() => now + 61_000)
    await fireEvent.press(screen.getByTestId('resend'))
    expect(
      await screen.findByText(
        'If a@b.co has an account, a new code is on its way. Use the newest one.',
      ),
    ).toBeTruthy()
    clock.mockRestore()
    expect(asked).toEqual(['recover a@b.co', 'recover a@b.co'])
  })

  it('once used is replaced at once', async () => {
    await toPassword()
    await fireEvent.press(screen.getByTestId('back'))
    await press()
    await screen.findByText('Check your email')
    expect(asked.at(-1)).toBe('recover a@b.co')
  })

  it('of an account that signs in with Apple leads back to Apple', async () => {
    providers = ['apple']
    await toCode()
    await enter('123456')
    expect(await screen.findByText('This account uses Apple')).toBeTruthy()
    await press()
    expect(mockBack).toHaveBeenCalledTimes(1)
    expect(storedUserId()).toBeNull()
  })
})

describe('the new password', () => {
  it('is long enough, and a lost connection keeps everything for another try', async () => {
    await toPassword()
    await choose('abc')
    expect(await screen.findByText('Use at least 6 characters.')).toBeTruthy()
    refuse.user = 'down'
    await choose('secret2')
    expect(await screen.findByText('No connection. Check it and try again.')).toBeTruthy()
    expect(storedUserId()).toBeNull()
    refuse.user = null
    await press()
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/welcome-back'))
  })

  it('that is the old one after all signs in too', async () => {
    await toPassword()
    refuse.user = [422, 'same_password']
    await choose('secret1')
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/welcome-back'))
  })
})

describe('ways in and out', () => {
  it('back goes one step, then to where it was opened from, or to sign-in', async () => {
    await toCode()
    await fireEvent.press(screen.getByTestId('back'))
    expect(await screen.findByText('Forgot your password?')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('back'))
    expect(mockBack).toHaveBeenCalledTimes(1)
    mockBehind = false
    await fireEvent.press(screen.getByTestId('back'))
    expect(mockReplace).toHaveBeenCalledWith('/sign-in')
  })

  it('sign-in and "You already have an account" lead here with the email typed so far', async () => {
    const there = { pathname: '/reset-password', params: { email: 'c@d.co' } }
    const view = await render(<SignIn />)
    await fireEvent.changeText(screen.getByLabelText('Email'), 'c@d.co')
    await fireEvent.press(screen.getByText(/Forgot password/))
    expect(mockNavigate).toHaveBeenLastCalledWith(there)
    await view.unmount()
    mockNavigate.mockClear()
    await render(<SaveProgress />)
    await fireEvent.press(screen.getByTestId('log-in'))
    await fireEvent.changeText(screen.getByLabelText('Email'), 'c@d.co')
    await fireEvent.press(screen.getByTestId('forgot'))
    expect(mockNavigate).toHaveBeenLastCalledWith(there)
  })
})
