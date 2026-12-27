import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { GIVE_UP_MS, NO_ANSWER } from './time-limit'

type Options = {
  global?: { fetch: typeof fetch }
  db?: { retry?: boolean }
  auth: { storageKey?: string }
}
type Session = { data: { session: { access_token: string } | null }; error: Error | null }
const mockSession = jest.fn<() => Promise<Session>>()
const mockCreate = jest.fn((_url: string, _key: string, _options: Options) => ({
  auth: { getSession: () => mockSession() },
}))
const mockStorage = new Map<string, string>()
jest.mock('expo-sqlite/localStorage/install', () => ({}))
jest.mock('expo-secure-store', () => ({}))
jest.mock('@supabase/supabase-js', () => ({
  createClient: (url: string, key: string, options: Options) => mockCreate(url, key, options),
  AuthRetryableFetchError: Error,
}))

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://abc.example.co'
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'public-key'
const g = globalThis as unknown as { localStorage: unknown; fetch: unknown }
g.localStorage = { getItem: (k: string) => mockStorage.get(k) ?? null }
const net = jest.fn<(url: unknown, init?: RequestInit) => Promise<unknown>>()
g.fetch = net

const { storedUserId, supabase } = jest.requireActual<typeof import('./supabase')>('./supabase')
const options = mockCreate.mock.calls[0][2]
const ask = (path: string, bearer: string) =>
  options.global!.fetch(`https://abc.example.co${path}`, {
    headers: { Authorization: `Bearer ${bearer}` },
  })

beforeEach(() => {
  mockStorage.clear()
  net.mockReset().mockResolvedValue('answer')
})

describe('the saved session', () => {
  const save = (v: string) => mockStorage.set(options.auth.storageKey!, v)

  it('says who is signed in, under the key the library itself uses', () => {
    expect(options.auth.storageKey).toBe('sb-abc-auth-token')
    expect(storedUserId()).toBeNull()
    save('{"user":{"id":"u1"}}')
    expect(storedUserId()).toBe('u1')
    save('{')
    expect(storedUserId()).toBeNull()
  })

  it('never asks for a player’s data as nobody: "nothing" would pass for the truth', async () => {
    save('{"user":{"id":"u1"}}')
    await expect(ask('/rest/v1/circle_members', 'public-key')).rejects.toThrow(NO_ANSWER)
    expect(net).not.toHaveBeenCalled()
    await ask('/rest/v1/circle_members', 'a-token')
    await ask('/auth/v1/token', 'public-key') // how the session gets well again
    expect(net).toHaveBeenCalledTimes(2)
  })

  it('leaves signed-out requests alone (an invite code is looked up before there is an account)', async () => {
    await ask('/rest/v1/rpc/preview_circle', 'public-key')
    expect(net).toHaveBeenCalledTimes(1)
  })
})

describe('while the test panel has moved the time', () => {
  it('reads and signs in as always, and sends nothing', async () => {
    const { preview } = jest.requireActual<typeof import('./clock')>('./clock')
    const send = (path: string, method: string) =>
      options.global!.fetch(`https://abc.example.co${path}`, { method })
    await send('/rest/v1/rpc/season_collect', 'POST')
    preview(1)
    for (const m of ['POST', 'PATCH', 'DELETE'])
      await expect(send('/rest/v1/x', m)).rejects.toThrow(NO_ANSWER)
    expect(net).toHaveBeenCalledTimes(1)
    await send('/rest/v1/x', 'GET')
    await send('/auth/v1/token', 'POST')
    expect(net).toHaveBeenCalledTimes(3)
    jest.resetModules()
  })
})

describe('a server that takes the connection and never answers', () => {
  beforeEach(() => void jest.useFakeTimers())
  afterEach(() => void jest.useRealTimers())
  const silent = () =>
    net.mockImplementation(
      (_url, init) =>
        new Promise((_ok, no) =>
          init!.signal!.addEventListener('abort', () => no(new Error('aborted'))),
        ),
    )

  it.each(['/rest/v1/circle_members', '/rest/v1/rpc/complete_reading', '/auth/v1/token'])(
    '%s fails after 10 seconds, in words a player can use',
    async (path) => {
      silent()
      const asked = expect(ask(path, 'a-token')).rejects.toThrow(NO_ANSWER)
      await jest.advanceTimersByTimeAsync(GIVE_UP_MS)
      await asked
    },
  )

  it('gives a photo longer', async () => {
    silent()
    const failed = jest.fn()
    ask('/storage/v1/object/avatars/u1', 'a-token').catch(failed)
    await jest.advanceTimersByTimeAsync(GIVE_UP_MS * 2)
    expect(failed).not.toHaveBeenCalled()
    await jest.advanceTimersByTimeAsync(60_000)
    expect(failed).toHaveBeenCalled()
  })

  it('does not wait longer for a session that must be refreshed first', async () => {
    mockSession.mockReturnValue(new Promise(() => undefined))
    const asked = supabase.auth.getSession()
    await jest.advanceTimersByTimeAsync(GIVE_UP_MS)
    await expect(asked).resolves.toMatchObject({
      data: { session: null },
      error: expect.any(Error),
    })
  })

  it('hands a session that is there straight on, and leaves no timer behind', async () => {
    const answer = { data: { session: { access_token: 't' } }, error: null }
    mockSession.mockResolvedValue(answer)
    await expect(supabase.auth.getSession()).resolves.toBe(answer)
    expect(jest.getTimerCount()).toBe(0)
  })

  it('leaves trying again to the app: the library’s own tries came on top of it', () => {
    expect(options.db).toEqual({ retry: false })
  })
})
