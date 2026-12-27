// Happy-path + loading/error tests for the loop routes. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import ChatHistory from '../app/(main)/chat-history'
import SignIn from '../app/(auth)/sign-in'

type Q = {
  data?: unknown
  isPending?: boolean
  isError?: boolean
  isSuccess?: boolean
  error?: Error
  refetch?: () => void
}
const mockBack = jest.fn()
const mockPush = jest.fn()
const mockReplace = jest.fn()
let mockCanGoBack = true
const mockDismissTo = jest.fn()
let mockParams: Record<string, string> = {}
const mockQ: Record<string, Q> = {}
const mockDelete = jest.fn()
const mockSignIn =
  jest.fn<
    (c: { email: string; password: string }) => Promise<{ error: { message: string } | null }>
  >()

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    canGoBack: () => mockCanGoBack,
    navigate: mockPush,
    dismissTo: mockDismissTo,
    replace: mockReplace,
  }),
  useLocalSearchParams: () => mockParams,
}))
jest.mock('@expo/vector-icons/Ionicons', () => ({ __esModule: true, default: () => null }))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))
jest.mock('../lib/supabase', () => ({
  supabase: {
    auth: { signInWithPassword: (c: { email: string; password: string }) => mockSignIn(c) },
  },
}))
jest.mock('../hooks/use-auth-context', () => ({
  useUserId: () => 'u1',
  useAuthContext: () => ({
    profile: { display_name: 'Ruth', avatar_url: null },
  }),
}))
jest.mock('../hooks/queries', () => ({
  useConversations: () => mockQ.conversations,
  useDeleteConversation: () => ({ mutate: mockDelete }),
  qk: { members: (id: string) => ['members', id] },
}))

beforeEach(() => {
  jest.clearAllMocks()
  mockParams = {}
  mockCanGoBack = true
  for (const k of Object.keys(mockQ)) delete mockQ[k]
})

describe('Chat history', () => {
  const conv = { id: 'a1', title: 'On grace', mood: null, updated_at: new Date().toISOString() }
  it('lists chats and reopens one', async () => {
    mockQ.conversations = { data: [conv], isPending: false, isError: false }
    await render(<ChatHistory />)
    await fireEvent.press(screen.getByText('On grace'))
    expect(mockDismissTo).toHaveBeenCalledWith({ pathname: '/chat', params: { id: 'a1' } })
  })
  it('shows the empty state with no chats', async () => {
    mockQ.conversations = { data: [], isPending: false, isError: false }
    await render(<ChatHistory />)
    expect(screen.getByText('No chats yet')).toBeTruthy()
  })
  it('shows skeleton rows while loading, without the list', async () => {
    mockQ.conversations = { isPending: true }
    await render(<ChatHistory />)
    expect(screen.queryByText('New chat')).toBeNull()
    expect(screen.queryByText('No chats yet')).toBeNull()
  })
  it('keeps the list when only the refresh failed', async () => {
    mockQ.conversations = { data: [conv], isPending: false, isError: true }
    await render(<ChatHistory />)
    expect(screen.getByText('On grace')).toBeTruthy()
  })
  it('shows the error with a retry', async () => {
    const refetch = jest.fn()
    mockQ.conversations = { isPending: false, isError: true, error: new Error('boom'), refetch }
    await render(<ChatHistory />)
    await fireEvent.press(screen.getByText('Try again'))
    expect(refetch).toHaveBeenCalled()
  })
})

describe('Sign in', () => {
  const fill = async (email: string, password: string) => {
    await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), email)
    await fireEvent.changeText(screen.getByLabelText('Password'), password)
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }))
  }
  it('signs in with the trimmed email', async () => {
    mockSignIn.mockResolvedValue({ error: null })
    await render(<SignIn />)
    await fill(' a@b.co ', 'secret')
    await waitFor(() =>
      expect(mockSignIn).toHaveBeenCalledWith({ email: 'a@b.co', password: 'secret' }),
    )
    expect(mockReplace).toHaveBeenCalledWith('/welcome-back')
  })
  it('validates before calling the server', async () => {
    await render(<SignIn />)
    await fill('nope', '')
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    expect(mockSignIn).not.toHaveBeenCalled()
  })
  it('shows the server error', async () => {
    mockSignIn.mockResolvedValue({ error: { message: 'Invalid login' } })
    await render(<SignIn />)
    await fill('a@b.co', 'bad')
    expect(await screen.findByText('Invalid login')).toBeTruthy()
  })
})
