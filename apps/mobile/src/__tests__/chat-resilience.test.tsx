// Retry (chat) and delete (history + service) for issue #193.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Chat from '../app/(main)/chat'
import ChatHistory from '../app/(main)/chat-history'
import { deleteConversation, sendAsk } from '../services/chat'
import { supabase } from '../lib/supabase'
import { ServerError } from '../lib/server'

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    dismissTo: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
  Stack: { Screen: () => null },
}))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))
const mockRefresh = jest.fn()
jest.mock('../lib/pro', () => ({ refreshPro: async () => mockRefresh() }))
jest.mock('../services/chat', () => ({ sendAsk: jest.fn(), deleteConversation: jest.fn() }))
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'me' }) }))
jest.mock('../lib/pasture-storage', () => ({ readLocal: () => 'yes', writeLocal: () => true }))
jest.mock('../lib/supabase', () => ({ supabase: { from: jest.fn() } }))
jest.mock('../lib/online', () => ({ useIsOnline: () => true, checkOnline: jest.fn() }))

const mockMutate = jest.fn()
jest.mock('../hooks/queries', () => ({
  qk: { conversations: ['c'], messages: (id: string) => ['m', id] },
  useConversationMessages: () => ({ data: undefined, isPending: false }),
  useConversations: () => ({
    data: [{ id: 'c1', title: 'Peace', mood: null, updated_at: new Date().toISOString() }],
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useDeleteConversation: () => ({ mutate: mockMutate }),
}))

const ask = sendAsk as jest.MockedFunction<typeof sendAsk>
const answer = {
  requestId: 'r',
  conversationId: 'conv',
  text: 'Be still.',
  citations: [],
  crisis: false,
}

describe('Chat retry', () => {
  beforeEach(() => {
    ask.mockReset()
    mockRefresh.mockClear()
  })

  it('asks the store again, and keeps retry, when the server knows of no subscription', async () => {
    ask.mockRejectedValueOnce(new ServerError('We can’t see your subscription yet.', 'paywall'))
    await render(<Chat />)
    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'Help me rest')
    await fireEvent.press(screen.getByLabelText('Send'))

    expect(await screen.findByText('Try again')).toBeTruthy()
    expect(mockRefresh).toHaveBeenCalledTimes(1)
  })

  it('does not ask the store for other errors', async () => {
    ask.mockRejectedValueOnce(new ServerError('Too fast.', 'rate_limited'))
    await render(<Chat />)
    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'Help me rest')
    await fireEvent.press(screen.getByLabelText('Send'))

    expect(await screen.findByText('Try again')).toBeTruthy()
    expect(mockRefresh).not.toHaveBeenCalled()
  })

  it('re-sends the last user message once, without duplicating it', async () => {
    ask
      .mockRejectedValueOnce(new Error('Connection lost. Please try again.'))
      .mockResolvedValueOnce(answer as never)
    await render(<Chat />)
    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'Help me rest')
    await fireEvent.press(screen.getByLabelText('Send'))

    await fireEvent.press(await screen.findByText('Try again'))

    expect(await screen.findByText('Be still.')).toBeTruthy()
    expect(ask).toHaveBeenCalledTimes(2)
    expect(ask.mock.calls[1][0].message).toBe('Help me rest')
    expect(screen.getAllByText('Help me rest')).toHaveLength(1)
    expect(screen.queryByText('Try again')).toBeNull()
  })
})

describe('Delete conversation', () => {
  it('asks for confirmation before deleting from history', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    await render(<ChatHistory />)
    await fireEvent.press(screen.getByLabelText('Delete chat'))
    expect(mockMutate).not.toHaveBeenCalled()

    const buttons = alert.mock.calls[0][2]!
    buttons.find((b) => b.text === 'Delete')!.onPress!()
    expect(mockMutate).toHaveBeenCalledWith('c1')
  })

  it('fails when RLS let nothing be deleted', async () => {
    const real = jest.requireActual<typeof import('../services/chat')>('../services/chat')
    const chain = (data: unknown[]) => ({
      delete: () => ({ eq: () => ({ select: () => Promise.resolve({ data, error: null }) }) }),
    })
    ;(supabase.from as jest.Mock)
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([{ id: 'c1' }]))
    await expect(real.deleteConversation('c1')).rejects.toThrow('Could not delete')
    await expect(real.deleteConversation('c1')).resolves.toBeUndefined()
    expect(deleteConversation).not.toHaveBeenCalled()
  })
})
