// Logging in never overwrites a player: the real Supabase client, with only the network faked.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import SaveProgress from '../app/(auth)/onboarding/12'
import SignIn from '../app/(auth)/sign-in'
import { Screen } from '../components/onboarding/Screen'
import WelcomeBack from '../app/(auth)/welcome-back'
import { bindLook, getMyLook, setMyLook } from '../lib/look-store'
import { getDraft, resetDraftCacheForTests, updateDraft } from '../lib/onboarding-draft'
import { DEFAULT_LOOK } from '../lib/sheepLook'
import { supabase } from '../lib/supabase'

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
jest.mock('expo-apple-authentication', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
  return {
    AppleAuthenticationScope: { EMAIL: 1 },
    AppleAuthenticationButtonType: { CONTINUE: 1 },
    AppleAuthenticationButtonStyle: { BLACK: 1 },
    AppleAuthenticationButton: (p: { onPress: () => void }) => <Text onPress={p.onPress}>Continue with Apple</Text>,
    signInAsync: async () => ({ identityToken: 'tok' }),
  }
})
const mockReplace = jest.fn()
const mockNavigate = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, navigate: mockNavigate, back: jest.fn(), canGoBack: () => true }),
  usePathname: () => '/onboarding/12',
}))
jest.mock('../lib/superwall', () => ({ usePlacement: () => ({ registerPlacement: async () => undefined }) }))

type Account = { name: string; look: object | null; circle: string | null; played: boolean }
let account: Account
/** Every request that could change a player's data. */
let writes: string[]
/** `rest`: the database cannot be reached. `answer`: the draft lands, its answer does not. */
let down: 'rest' | 'answer' | 'all' | null

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
const user = { id: 'u1', aud: 'authenticated', email: 'a@b.co', created_at: '2020-01-01T00:00:00Z', identities: [{}] }
const session = () => {
  const exp = Math.floor(Date.now() / 1000) + 3600
  return { access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: 'u1', exp })}.c2ln`, refresh_token: 'r', expires_in: 3600, expires_at: exp, token_type: 'bearer', user }
}
const answer = (body: unknown, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input))
  const method = init?.method ?? 'GET'
  if (down === 'all') throw new TypeError('Network request failed')
  if (url.pathname.startsWith('/auth/v1/')) {
    if (url.pathname.endsWith('/logout')) return answer(null, 204)
    if (url.pathname.endsWith('/user')) return answer(user)
    if (url.pathname.endsWith('/signup'))
      return answer({ code: 'user_already_exists', error_code: 'user_already_exists', msg: 'User already registered' }, 422)
    return answer(session())
  }
  if (down === 'rest') throw new TypeError('Network request failed')
  const table = url.pathname.split('/').pop()!
  if (method !== 'GET') {
    writes.push(table)
    if (table === 'complete_onboarding') {
      const body = JSON.parse(String(init!.body))
      account = { name: body.display, look: body.answers.look, circle: body.answers.circleName, played: true }
      if (down === 'answer') throw new TypeError('Network request failed')
    }
    return answer(null)
  }
  const row = { user_id: 'u1' }
  if (table === 'profiles') return answer([{ sheep_look: account.look, display_name: account.name }])
  if (table === 'circle_members')
    return answer(account.circle ? [{ ...row, circle: { id: 'c1', name: account.circle } }] : [])
  return answer(account.played && table === 'pasture_gifts' ? [row] : [])
}) as typeof fetch

const DRAFT = { path: 'create' as const, circleName: 'Draft Circle' }
beforeEach(async () => {
  await supabase.auth.signOut({ scope: 'local' })
  resetDraftCacheForTests()
  bindLook('someone')
  bindLook(null)
  setMyLook({ ...DEFAULT_LOOK, name: 'Draft' })
  updateDraft(DRAFT)
  mockReplace.mockReset()
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  account = { name: 'Ruth', look: { ...DEFAULT_LOOK, name: 'Pip' }, circle: 'Sunday Crew', played: true }
  writes = []
  down = null
})

const apple = () => fireEvent.press(screen.getByText('Continue with Apple'))
const email = async () => {
  await fireEvent.press(screen.getByTestId('log-in'))
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@b.co')
  await fireEvent.changeText(screen.getByLabelText('Password'), 'secret1')
  await fireEvent.press(screen.getByTestId('submit'))
}
const signInScreen = async () => {
  await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'a@b.co')
  await fireEvent.changeText(screen.getByLabelText('Password'), 'secret1')
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }))
}
const welcomed = () => waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/welcome-back'))

describe.each([
  ['with a circle', 'Sunday Crew'],
  ['without a circle', null],
])('an account %s keeps everything', (_n, circle) => {
  beforeEach(() => void (account.circle = circle))

  it.each([
    ['step 12, email', SaveProgress, email],
    ['step 12, Apple', SaveProgress, apple],
    ['sign-in, Apple', SignIn, apple],
  ])('%s: nothing is written, and they are welcomed back', async (_w, Page, go) => {
    await render(<Page />)
    await go()
    await welcomed()
    expect(writes).toEqual([])
  })

  it('welcome back shows their own name and circle, and Continue leaves the draft behind', async () => {
    await supabase.auth.signInWithPassword({ email: 'a@b.co', password: 'secret1' })
    bindLook('u1')
    await render(<WelcomeBack />)
    expect(await screen.findByText('Welcome back, Ruth.')).toBeTruthy()
    if (circle) expect(await screen.findByText(circle)).toBeTruthy()
    else expect(screen.queryByTestId('circle-chip')).toBeNull()
    await fireEvent.press(screen.getByTestId('continue'))
    expect(mockReplace).toHaveBeenCalledWith('/today')
    expect(getDraft()).toEqual({})
    expect(writes).toEqual([])
  })
})

it('email on the sign-in screen is welcomed back too', async () => {
  await render(<SignIn />)
  await signInScreen()
  await welcomed()
  expect(writes).toEqual([])
})

it('"Create account" with an email that exists offers to log in, and writes nothing', async () => {
  await render(<SaveProgress />)
  await fireEvent.press(screen.getByTestId('email'))
  await fireEvent.changeText(screen.getByLabelText('What should your circle call you?'), 'Ana')
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@b.co')
  await fireEvent.changeText(screen.getByLabelText('Password'), 'secret1')
  await fireEvent.press(screen.getByTestId('submit'))
  expect(await screen.findByText('You already have an account.')).toBeTruthy()
  expect(screen.getByTestId('taken-log-in')).toBeTruthy()
  expect(writes).toEqual([])
})

it('"Make a new account instead" signs out, keeps the draft and its sheep, and returns to step 12', async () => {
  await supabase.auth.signInWithPassword({ email: 'a@b.co', password: 'secret1' })
  bindLook('u1')
  await render(<WelcomeBack />)
  await fireEvent.press(screen.getByTestId('new-account'))
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/onboarding/12'))
  expect((await supabase.auth.getSession()).data.session).toBeNull()
  bindLook(null)
  expect(getDraft()).toEqual(DRAFT)
  expect(getMyLook().name).toBe('Draft')
})

it('"Make a new account instead" offline: signed out all the same, and still on to step 12', async () => {
  await supabase.auth.signInWithPassword({ email: 'a@b.co', password: 'secret1' })
  bindLook('u1')
  await render(<WelcomeBack />)
  down = 'all'
  await fireEvent.press(screen.getByTestId('new-account'))
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/onboarding/12'))
  expect(getDraft()).toEqual(DRAFT)
})

it('an onboarding screen’s "I already have an account" opens sign-in without stacking', async () => {
  await render(<Screen haveAccount>{null}</Screen>)
  await fireEvent.press(screen.getByTestId('have-account'))
  expect(mockNavigate).toHaveBeenCalledWith('/sign-in')
})

describe('a brand new Apple account', () => {
  beforeEach(() => void (account = { name: 'a', look: null, circle: null, played: false }))
  const made = () => waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/onboarding/13'))

  it('gets the draft once', async () => {
    await render(<SaveProgress />)
    await apple()
    await made()
    expect(writes).toEqual(['complete_onboarding'])
    expect(account.circle).toBe('Draft Circle')
    expect(getMyLook().name).toBe('Draft')
  })

  it('offline halfway: says so, writes nothing, and the retry works', async () => {
    down = 'rest'
    await render(<SaveProgress />)
    await apple()
    expect(await screen.findByText(/Network request failed/)).toBeTruthy()
    expect(writes).toEqual([])
    expect((await supabase.auth.getSession()).data.session).toBeNull()
    down = null
    await apple()
    await made()
    expect(writes).toEqual(['complete_onboarding'])
  })

  it('the answer is lost: the retry goes on as the new account, without writing again', async () => {
    down = 'answer'
    await render(<SaveProgress />)
    await apple()
    expect(await screen.findByText(/Network request failed/)).toBeTruthy()
    down = null
    await apple()
    await made()
    expect(writes).toEqual(['complete_onboarding'])
  })

  it('closed halfway (account made, nothing written): the next run fills it from the new draft', async () => {
    await supabase.auth.signOut({ scope: 'local' })
    resetDraftCacheForTests()
    updateDraft({ path: 'create', circleName: 'Second Run' })
    await render(<SaveProgress />)
    await apple()
    await made()
    expect(account.circle).toBe('Second Run')
  })

  it('from the sign-in screen, also halfway through onboarding: told there is no account, nothing written', async () => {
    await render(<SignIn />)
    await apple()
    expect(await screen.findByText(/no account for this Apple ID/)).toBeTruthy()
    expect(writes).toEqual([])
  })
})

it('signing out and into another account carries no look or draft over', async () => {
  await render(<SaveProgress />)
  await email()
  await welcomed()
  bindLook('u1')
  setMyLook({ ...DEFAULT_LOOK, name: 'Pip', hat: 'crown' })
  bindLook(null)
  bindLook('u2')
  expect(getMyLook().name).not.toBe('Pip')
  expect(getMyLook().hat).toBe('none')
})
