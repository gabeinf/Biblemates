import { beforeEach, describe, expect, it, jest } from '@jest/globals'

type Options = { global?: { fetch: typeof fetch }; auth: { storageKey?: string } }
const mockCreate = jest.fn((_url: string, _key: string, _options: Options) => ({ auth: {} }))
const mockStorage = new Map<string, string>()
jest.mock('expo-sqlite/localStorage/install', () => ({}))
jest.mock('expo-secure-store', () => ({}))
jest.mock('@supabase/supabase-js', () => ({
  createClient: (url: string, key: string, options: Options) => mockCreate(url, key, options),
}))

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://abc.example.co'
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'public-key'
const g = globalThis as unknown as { localStorage: unknown; fetch: unknown }
g.localStorage = { getItem: (k: string) => mockStorage.get(k) ?? null }
const net = jest.fn(async () => 'answer')
g.fetch = net

const { storedUserId } = jest.requireActual<typeof import('./supabase')>('./supabase')
const options = mockCreate.mock.calls[0][2]
const ask = (path: string, bearer: string) =>
  options.global!.fetch(`https://abc.example.co${path}`, {
    headers: { Authorization: `Bearer ${bearer}` },
  })

beforeEach(() => {
  mockStorage.clear()
  net.mockClear()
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
    await expect(ask('/rest/v1/circle_members', 'public-key')).rejects.toThrow('Network')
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
