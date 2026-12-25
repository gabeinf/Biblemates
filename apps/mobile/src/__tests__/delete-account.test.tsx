// Service + confirm-flow test for account deletion. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'
import Profile from '../app/(main)/profile'
import { deleteAccount } from '../services/profile'

const mockRpc = jest.fn<(fn: string) => Promise<{ error: { message: string } | null }>>()
const mockSignOut = jest.fn<(opts: unknown) => Promise<unknown>>()
const mockUnregister = jest.fn<() => Promise<void>>()

jest.mock('../lib/supabase', () => ({
  supabase: { rpc: (fn: string) => mockRpc(fn), auth: { signOut: (o: unknown) => mockSignOut(o) } },
}))
jest.mock('../services/notifications', () => ({
  unregisterPush: () => mockUnregister(),
  getPushPermission: async () => 'granted',
  registerForPush: jest.fn(),
}))
jest.mock('../hooks/use-auth-context', () => ({
  useAuthContext: () => ({ profile: { display_name: 'Me Self', avatar_url: null } }),
  useUserId: () => 'u1',
}))
jest.mock('../hooks/queries', () => ({
  useMyCircle: () => ({ data: ({ id: 'c1', name: 'Circle', invite_code: 'ABC123' }) }),
  useMembers: () => ({ isPending: false, data: [] }),
  usePrefs: () => ({ data: undefined }),
  useUpdatePrefs: () => ({ mutate: jest.fn() }),
  useLeaveCircle: () => ({ mutate: jest.fn() }),
  useStreakHistory: () => ({ data: undefined }),
  useStreak: () => 0,
  useSharedStreak: () => ({ data: null }), // a server without the shared streak
  useSeedBalance: () => ({ data: 0 }),
}))
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))

beforeEach(() => {
  jest.clearAllMocks()
  mockRpc.mockResolvedValue({ error: null })
  mockSignOut.mockResolvedValue({})
  mockUnregister.mockResolvedValue()
})

describe('deleteAccount service', () => {
  it('calls the delete_account RPC', async () => {
    await deleteAccount()
    expect(mockRpc).toHaveBeenCalledWith('delete_account')
  })

  it('throws the RPC error message', async () => {
    mockRpc.mockResolvedValue({ error: { message: 'nope' } })
    await expect(deleteAccount()).rejects.toThrow('nope')
  })
})

describe('Delete account flow', () => {
  const pressButton = (buttons: AlertButton[] | undefined, text: string) =>
    buttons?.find((b) => b.text === text)?.onPress?.()

  it('deletes only after two confirmations, then signs out', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    await render(<Profile />)
    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }))
    expect(alert).toHaveBeenCalledTimes(1)
    expect(mockRpc).not.toHaveBeenCalled()

    pressButton(alert.mock.calls[0][2], 'Continue')
    expect(alert).toHaveBeenCalledTimes(2)
    expect(mockRpc).not.toHaveBeenCalled()

    pressButton(alert.mock.calls[1][2], 'Delete forever')
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' }))
    expect(mockRpc).toHaveBeenCalledWith('delete_account')
  })

  it('stays signed in and reports an RPC failure', async () => {
    mockRpc.mockResolvedValue({ error: { message: 'boom' } })
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    await render(<Profile />)
    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }))
    pressButton(alert.mock.calls[0][2], 'Continue')
    pressButton(alert.mock.calls[1][2], 'Delete forever')
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not delete account', 'boom'))
    expect(mockSignOut).not.toHaveBeenCalled()
  })
})
