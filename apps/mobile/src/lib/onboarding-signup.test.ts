import { describe, expect, it, jest } from '@jest/globals'
import { OnboardingDraftSchema } from '@biblemates/shared'
import { DEFAULT_LOOK, type SheepLook } from './sheepLook'
import {
  DEFAULT_DAYS,
  onboardingPayload,
  signInWithAppleToken,
  signUpErrorMessage,
} from './onboarding-signup'

const draft = OnboardingDraftSchema.parse({
  path: 'create',
  displayName: 'Ana',
  circleName: 'The Sunday Crew',
  daysPerWeek: 7,
  inviteCode: 'ABC123',
  seeds: 5,
})
const look = { ...DEFAULT_LOOK, name: 'Pip', wool: 'sky' } as SheepLook

describe('onboardingPayload', () => {
  it('create: the circle name, the days a week and the sheep', () => {
    expect(onboardingPayload(draft, look)).toEqual({
      path: 'create',
      circleName: 'The Sunday Crew',
      daysPerWeek: 7,
      look,
    })
  })

  it('create without a pick reads five days a week and leaves the look out', () => {
    expect(onboardingPayload({ circleName: 'The Flock' })).toEqual({
      path: 'create',
      circleName: 'The Flock',
      daysPerWeek: DEFAULT_DAYS,
    })
  })

  it('join: only the invite code (and the sheep), never a circle name to create', () => {
    expect(onboardingPayload({ ...draft, path: 'join' }, look)).toEqual({
      path: 'join',
      inviteCode: 'ABC123',
      look,
    })
  })

  it('never carries the friends: they stay in memory', () => {
    const withFriends = { ...draft, friends: [{ id: '1', name: 'Ruth', phone: '555' }] }
    expect(JSON.stringify(onboardingPayload(withFriends, look))).not.toMatch(/Ruth|555|friends/)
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
  const session = { access_token: 'a', refresh_token: 'r', user: { id: 'u1' } }
  type Err = { message: string; code?: string } | null
  const make = (rpcError: Err, tables: Record<string, { data?: unknown[]; error?: Err }> = {}) => ({
    scratch: {
      auth: {
        signInWithIdToken: jest.fn(async () => ({ data: { session }, error: null })),
        signOut: jest.fn(async (_o: { scope: 'local' }) => ({})),
      },
      from: (table: string) => ({
        select: () => ({
          eq: () => ({ limit: async () => ({ data: [], error: null, ...tables[table] }) }),
        }),
      }),
      rpc: jest.fn(async (_fn: string, _args: unknown) => ({ error: rpcError })),
    },
    main: { auth: { setSession: jest.fn(async (_s: unknown) => ({ error: null })) } },
  })

  it('a new account: applies the draft in one write, then hands the session to the app', async () => {
    const c = make(null, { profiles: { data: [{ sheep_look: null }] } })
    expect(await signInWithAppleToken(c, 'tok', draft, look)).toEqual({ userId: 'u1', existing: false })
    expect(c.scratch.rpc).toHaveBeenCalledTimes(1)
    expect(c.scratch.rpc).toHaveBeenCalledWith('complete_onboarding', {
      answers: onboardingPayload(draft, look),
      display: 'Ana',
    })
    expect(c.main.auth.setSession).toHaveBeenCalledWith(session)
  })

  it.each([
    ['a sheep', 'profiles', [{ sheep_look: { name: 'Pip' } }]],
    ['a circle', 'circle_members', [{ user_id: 'u1' }]],
    ['seeds', 'seed_ledger', [{ user_id: 'u1' }]],
    ['gifts', 'pasture_gifts', [{ user_id: 'u1' }]],
    ['a farm', 'pasture_farms', [{ user_id: 'u1' }]],
  ])('an account with %s: nothing is written', async (_n, table, data) => {
    const c = make(null, { [table]: { data } })
    expect(await signInWithAppleToken(c, 'tok', draft, look)).toEqual({ userId: 'u1', existing: true })
    expect(c.scratch.rpc).not.toHaveBeenCalled()
  })

  it('never guesses "new" when the account cannot be read; a table an old server lacks is empty', async () => {
    const off = make(null, { circle_members: { error: { message: 'Network request failed' } } })
    expect(await signInWithAppleToken(off, 'tok', draft)).toEqual({ error: 'Network request failed' })
    expect(off.scratch.rpc).not.toHaveBeenCalled()
    expect(off.scratch.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    const old = make(null, { pasture_farms: { error: { code: 'PGRST205', message: 'no table' } } })
    expect(await signInWithAppleToken(old, 'tok', draft)).toEqual({ userId: 'u1', existing: false })
  })

  it('with no draft (the sign-in screen) a new account is not made up', async () => {
    const c = make(null)
    expect(await signInWithAppleToken(c, 'tok', null)).toHaveProperty('error')
    expect(c.scratch.rpc).not.toHaveBeenCalled()
    expect(c.main.auth.setSession).not.toHaveBeenCalled()
  })

  it('never signs the app in when the write fails', async () => {
    const c = make({ message: 'Database error' })
    expect(await signInWithAppleToken(c, 'tok', { ...draft, path: 'join' })).toEqual({
      error: expect.stringMatching(/invite code/),
    })
    expect(c.main.auth.setSession).not.toHaveBeenCalled()
  })
})
