// Who is signed in when the network is slow, gone or says no.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { onlineManager } from '@tanstack/react-query'
import { useAuthContext } from '../hooks/use-auth-context'
import AuthProvider from './auth-provider'

type Answer = { data: { claims: { sub: string } } | null; error: { status?: number } | null }
let mockStored: string | null = null
const mockClaims = jest.fn<() => Promise<Answer>>()
const mockProfile = jest.fn<() => Promise<{ data: unknown; error: unknown }>>()
let mockChanged: () => Promise<unknown> = async () => undefined
jest.mock('../lib/supabase', () => ({
  storedUserId: () => mockStored,
  supabase: {
    auth: {
      getClaims: () => mockClaims(),
      onAuthStateChange: (cb: () => Promise<unknown>) => {
        mockChanged = cb
        return { data: { subscription: { unsubscribe: () => undefined } } }
      },
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => mockProfile() }) }) }),
  },
}))

const me: Answer = { data: { claims: { sub: 'u1' } }, error: null }
const offline: Answer = { data: null, error: { status: 0 } }
const Probe = () => {
  const { isLoading, userId, profile } = useAuthContext()
  return (
    <Text>{isLoading ? 'loading' : `${userId ?? 'nobody'} ${profile?.display_name ?? '-'}`}</Text>
  )
}
const show = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  )

beforeEach(() => {
  mockStored = null
  mockClaims.mockReset().mockResolvedValue(me)
  mockProfile.mockReset().mockResolvedValue({ data: { display_name: 'Ruth' }, error: null })
})

describe('AuthProvider', () => {
  it('knows the saved player in the first render, while the server is still silent', async () => {
    mockStored = 'u1'
    mockClaims.mockReturnValue(new Promise(() => undefined))
    mockProfile.mockReturnValue(new Promise(() => undefined))
    await show()
    expect(screen.getByText('u1 -')).toBeTruthy()
  })

  it.each([
    ['offline', { status: 0 }],
    ['a timeout', {}],
    ['a server that is down', { status: 503 }],
  ])(
    'keeps the player signed in through %s, at launch and when the app comes back',
    async (_n, error) => {
      mockStored = 'u1'
      await show()
      expect(screen.getByText('u1 Ruth')).toBeTruthy()
      mockClaims.mockResolvedValue({ data: null, error })
      mockProfile.mockResolvedValue({ data: null, error: { message: 'offline' } })
      await act(async () => void (await mockChanged()))
      expect(screen.getByText('u1 Ruth')).toBeTruthy()
    },
  )

  it('asks for a profile it could not read again once the connection is back', async () => {
    mockStored = 'u1'
    mockProfile.mockResolvedValue({ data: null, error: { message: 'offline' } })
    await show()
    expect(screen.getByText('u1 -')).toBeTruthy()
    mockProfile.mockResolvedValue({ data: { display_name: 'Ruth' }, error: null })
    onlineManager.setOnline(false)
    await act(async () => onlineManager.setOnline(true))
    expect(screen.getByText('u1 Ruth')).toBeTruthy()
  })

  it('signs out when the session has ended, or was refused', async () => {
    mockStored = 'u1'
    await show()
    mockClaims.mockResolvedValue({ data: null, error: null })
    await act(async () => void (await mockChanged()))
    expect(screen.getByText('nobody -')).toBeTruthy()

    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    mockClaims.mockResolvedValue(me)
    await act(async () => void (await mockChanged()))
    mockClaims.mockResolvedValue({ data: null, error: { status: 403 } })
    await act(async () => void (await mockChanged()))
    expect(screen.getByText('nobody -')).toBeTruthy()
    log.mockRestore()
  })

  it('is signed out, not stuck, with no saved session and no network', async () => {
    mockClaims.mockResolvedValue(offline)
    await show()
    expect(screen.getByText('nobody -')).toBeTruthy()
  })
})
