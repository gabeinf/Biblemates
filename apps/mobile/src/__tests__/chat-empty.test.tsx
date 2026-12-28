// Empty-state tests for Chat and Chat history. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Chat from '../app/(main)/chat'
import ChatHistory from '../app/(main)/chat-history'

let mockMood: string | undefined
jest.mock('../components/ui/LambView', () => {
  const { LambStatic } = jest.requireActual(
    '../components/ui/LambStatic',
  ) as typeof import('../components/ui/LambStatic')
  return {
    LambView: (p: object & { mood?: string }) => {
      mockMood = p.mood
      return <LambStatic {...(p as object as React.ComponentProps<typeof LambStatic>)} />
    },
  }
})

let mockParams: { id?: string } = {}
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    dismissTo: jest.fn(),
  }),
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))
jest.mock('../lib/pro', () => ({}))
jest.mock('../services/chat', () => ({ sendAsk: jest.fn() }))
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'me' }) }))
jest.mock('../lib/pasture-storage', () => ({ readLocal: () => 'yes', writeLocal: () => true }))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
let mockOnline = true
const mockCheckOnline = jest.fn()
jest.mock('../lib/online', () => ({ useIsOnline: () => mockOnline, checkOnline: () => mockCheckOnline() }))

const mockQuery = <T,>(data: T) => ({ data, isPending: false, isError: false, refetch: jest.fn() })
let mockConversations: unknown[] = []
jest.mock('../hooks/queries', () => ({
  qk: { conversations: ['c'], messages: (id: string) => ['m', id] },
  useConversationMessages: () => ({
    data: [{ id: 'm1', role: 'user', content: 'Hello', citations: [], crisis: false }],
    isPending: false,
  }),
  useConversations: () => mockQuery(mockConversations),
  useDeleteConversation: () => ({ mutate: jest.fn() }),
}))

describe('Chat empty state', () => {
  beforeEach(() => {
    mockParams = {}
    mockOnline = true
  })

  it('shows one lamb above the welcome, and it follows the keyboard animation', async () => {
    await render(<Chat />)
    expect(screen.getAllByLabelText('A lamb')).toHaveLength(1)
    expect(screen.getByText('How are you feeling?')).toBeTruthy()
    expect(useReanimatedKeyboardAnimation).toHaveBeenCalled()
    expect(mockMood).toBe('curious')
  })

  it('has no lamb once a conversation is open', async () => {
    mockParams = { id: 'conv1' }
    await render(<Chat />)
    expect(screen.getByText('Hello')).toBeTruthy()
    expect(screen.queryByLabelText('A lamb')).toBeNull()
  })
})

describe('Chat offline', () => {
  it('shows an offline message with retry, and blocks sending', async () => {
    mockOnline = false
    await render(<Chat />)
    expect(screen.getByText("You're offline. Chat needs a connection.")).toBeTruthy()
    await fireEvent.press(screen.getByText('Try again'))
    expect(mockCheckOnline).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Send').props.accessibilityState?.disabled).toBe(true)
  })
})

describe('Chat history empty state', () => {
  it('shows one lamb when there are no chats', async () => {
    mockConversations = []
    await render(<ChatHistory />)
    expect(screen.getAllByLabelText('A lamb')).toHaveLength(1)
    expect(screen.getByText('No chats yet')).toBeTruthy()
    expect(mockMood).toBe('sleepy')
  })

  it('has no lamb when chats exist', async () => {
    mockConversations = [
      { id: 'c1', title: 'Peace', mood: null, updated_at: new Date().toISOString() },
    ]
    await render(<ChatHistory />)
    expect(screen.getByText('Peace')).toBeTruthy()
    expect(screen.queryByLabelText('A lamb')).toBeNull()
  })
})
