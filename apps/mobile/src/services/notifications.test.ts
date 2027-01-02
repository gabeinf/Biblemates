import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { answerPushPriming, getPushState, registerForPush, shouldPrimePush, syncTimezone } from './notifications'

const mockStore = new Map<string, string>()
const mockPerms = { status: 'undetermined', canAskAgain: true }
const mockRequest = jest.fn(async () => ({ status: 'granted' }))

jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
}))
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => mockPerms,
  requestPermissionsAsync: () => mockRequest(),
  getExpoPushTokenAsync: async () => ({ data: 'tok' }),
  setNotificationChannelAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
}))
jest.mock('expo-device', () => ({ isDevice: true }))
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: {}, easConfig: {} },
}))
const mockUpsert = jest.fn(async (..._a: unknown[]): Promise<{ error: null | { message: string } }> => ({ error: null }))
jest.mock('../lib/supabase', () => ({ supabase: { from: () => ({ upsert: mockUpsert }) } }))

beforeEach(() => {
  mockStore.clear()
  mockPerms.status = 'undetermined'
  mockPerms.canAskAgain = true
  mockRequest.mockClear()
  mockUpsert.mockClear()
})

describe('push priming', () => {
  it('shows the sheet when never answered and the OS has not been asked', async () => {
    expect(await shouldPrimePush()).toBe(true)
  })

  it('Yes: remembers and only then triggers the OS prompt', async () => {
    expect(mockRequest).not.toHaveBeenCalled()
    await answerPushPriming('u1', true)
    expect(mockRequest).toHaveBeenCalledTimes(1)
    mockPerms.status = 'granted'
    expect(await shouldPrimePush()).toBe(false)
  })

  it('asks again after a reinstall: the keychain still has the Yes, the OS has forgotten it', async () => {
    await answerPushPriming('u1', true)
    mockPerms.status = 'undetermined'
    expect(await shouldPrimePush()).toBe(true)
  })

  it('Not now: remembered, no OS prompt, never shown again', async () => {
    await answerPushPriming('u1', false)
    expect(mockRequest).not.toHaveBeenCalled()
    expect(await shouldPrimePush()).toBe(false)
  })

  it('skips the sheet when permission is already decided', async () => {
    mockPerms.status = 'granted'
    expect(await shouldPrimePush()).toBe(false)
    mockPerms.status = 'denied'
    mockPerms.canAskAgain = false
    expect(await shouldPrimePush()).toBe(false)
  })

  it('reports failed token storage so it can be retried on this device', async () => {
    mockPerms.status = 'granted'
    mockUpsert.mockResolvedValueOnce({ error: { message: 'offline' } })
    await expect(registerForPush('u1')).rejects.toThrow('offline')
    await expect(registerForPush('u1')).resolves.toBe('tok')
    expect(mockRequest).not.toHaveBeenCalled()
  })

  it('launch registration never asks the OS', async () => {
    await registerForPush('u1')
    expect(mockRequest).not.toHaveBeenCalled()
  })
})

describe('getPushState', () => {
  it('is on only once the server has the token', async () => {
    mockPerms.status = 'granted'
    expect(await getPushState('u1')).toBe('on')
    mockUpsert.mockResolvedValueOnce({ error: { message: 'row-level security' } })
    expect(await getPushState('u1')).toBe('lost')
    mockUpsert
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: 'no time zone' } })
    expect(await getPushState('u1')).toBe('on') // the token is there
  })

  it('tells a refusal from never having been asked, and asks only when told to', async () => {
    expect(await getPushState('u1')).toBe('ask')
    mockPerms.status = 'denied'
    expect(await getPushState('u1')).toBe('off')
    expect(mockRequest).not.toHaveBeenCalled()
    mockPerms.status = 'undetermined'
    expect(await getPushState('u1', true)).toBe('on')
    expect(mockRequest).toHaveBeenCalledTimes(1)
  })
})

describe('syncTimezone', () => {
  it('saves the device time zone with no permission (undetermined or denied)', async () => {
    for (const status of ['undetermined', 'denied']) {
      mockPerms.status = status
      mockUpsert.mockClear()
      await syncTimezone('u1')
      expect(mockUpsert).toHaveBeenCalledWith({
        user_id: 'u1',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      expect(mockRequest).not.toHaveBeenCalled()
    }
  })

  it('throws the server error so the caller can log it', async () => {
    mockUpsert.mockResolvedValueOnce({ error: { message: 'nope' } } as never)
    await expect(syncTimezone('u1')).rejects.toThrow('nope')
  })
})
