// Happy-path + loading/error tests for the loop routes. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Guided from '../app/(main)/guided'
import Reflect from '../app/(main)/reflect'
import EditProfile from '../app/(main)/edit-profile'
import ChatHistory from '../app/(main)/chat-history'
import VerseReflections from '../app/(main)/verse-reflections'
import PrayerRequest from '../app/(main)/prayer'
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
const mockMutate = jest.fn()
const mockDelete = jest.fn()
const mockUpdateProfile = jest.fn<(id: string, patch: unknown) => Promise<void>>()
const mockRefreshProfile = jest.fn<() => Promise<void>>()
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
jest.mock('expo-image-picker', () => ({}))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))
jest.mock('../lib/supabase', () => ({
  supabase: {
    auth: { signInWithPassword: (c: { email: string; password: string }) => mockSignIn(c) },
  },
}))
jest.mock('../services/profile', () => ({
  uploadAvatar: jest.fn(),
  removeAvatar: jest.fn(),
  updateProfile: (id: string, p: unknown) => mockUpdateProfile(id, p),
}))
jest.mock('../hooks/use-auth-context', () => ({
  useUserId: () => 'u1',
  useAuthContext: () => ({
    profile: { display_name: 'Ruth', avatar_url: null },
    refreshProfile: () => mockRefreshProfile(),
  }),
}))
jest.mock('../components/guided/GuidedShell', () => ({
  GuidedShell: () => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    return <Text>guided shell</Text>
  },
}))
jest.mock('../components/ReflectionCard', () => ({
  __esModule: true,
  default: ({ reflection }: { reflection: { body: string } }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    return <Text>{reflection.body}</Text>
  },
}))
jest.mock('../hooks/queries', () => ({
  useCircle: () => ({ id: 'c1', name: 'Grace Circle' }),
  useMyCircle: () => ({ data: { id: 'c1', name: 'Grace Circle' } }),
  useCircleStudy: () => mockQ.study,
  useMembers: () => mockQ.members,
  useCreateReflection: () => ({ mutate: mockMutate, isPending: false, error: null }),
  useCreatePrayerRequest: () => ({ mutate: mockMutate, isPending: false, error: null }),
  useConversations: () => mockQ.conversations,
  useDeleteConversation: () => ({ mutate: mockDelete }),
  useChapterReflections: () => mockQ.reflections,
  useChapter: () => mockQ.chapter,
  qk: { members: (id: string) => ['members', id] },
}))

const day = { day_number: 1, title: 'Abide', question: 'What does abiding mean?' }
const study = {
  id: 'cs1',
  started_on: new Date().toISOString().slice(0, 10),
  study: { total_days: 1, days: [day] },
}

beforeEach(() => {
  jest.clearAllMocks()
  mockParams = {}
  mockCanGoBack = true
  for (const k of Object.keys(mockQ)) delete mockQ[k]
  mockQ.study = { data: study, isPending: false, isError: false, refetch: jest.fn() }
  mockQ.members = { data: [], isPending: false, isError: false, refetch: jest.fn() }
  mockUpdateProfile.mockResolvedValue()
  mockRefreshProfile.mockResolvedValue()
})

describe('Guided', () => {
  it('shows the shell once the study loads', async () => {
    await render(<Guided />)
    expect(screen.getByText('guided shell')).toBeTruthy()
  })
  it('shows a spinner while loading', async () => {
    mockQ.study = { isPending: true }
    await render(<Guided />)
    expect(screen.queryByText('guided shell')).toBeNull()
    expect(screen.queryByText('Something went wrong')).toBeNull()
  })
  it('offers a retry on error', async () => {
    const refetch = jest.fn()
    mockQ.study = { isPending: false, isError: true, refetch }
    await render(<Guided />)
    await fireEvent.press(screen.getByText('Try again'))
    expect(refetch).toHaveBeenCalled()
  })
  it.each([
    ['loading', { isPending: true }],
    ['failed', { isError: true, refetch: jest.fn() }],
    ['no study', { data: null, refetch: jest.fn() }],
  ])('can always be left: %s', async (_name, study) => {
    mockQ.study = study
    await render(<Guided />)
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
    expect(mockBack).toHaveBeenCalledTimes(1)
  })
  it('goes to Today when it was opened by a link', async () => {
    mockCanGoBack = false
    mockQ.study = { isPending: true }
    await render(<Guided />)
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
    expect(mockBack).not.toHaveBeenCalled()
    expect(mockReplace).toHaveBeenCalledWith('/today')
  })
})

describe('Reflect', () => {
  it('submits a day reflection and goes back', async () => {
    mockParams = { mode: 'day', day: '1' }
    mockMutate.mockImplementation((_v, o) => (o as { onSuccess: () => void }).onSuccess())
    await render(<Reflect />)
    expect(screen.getByText('What does abiding mean?')).toBeTruthy()
    await fireEvent.changeText(screen.getByPlaceholderText('Write your answer…'), 'Stay close')
    await fireEvent.press(screen.getByText('Share'))
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        circleId: 'c1',
        body: 'Stay close',
        visibility: 'circle',
        circleStudyId: 'cs1',
        dayNumber: 1,
      }),
      expect.anything(),
    )
    expect(mockBack).toHaveBeenCalled()
  })
  it('keeps Share disabled while the study is loading', async () => {
    mockParams = { mode: 'day' }
    mockQ.study = { isPending: true }
    await render(<Reflect />)
    await fireEvent.changeText(screen.getByPlaceholderText('Write your answer…'), 'Hi')
    await fireEvent.press(screen.getByText('Share'))
    expect(mockMutate).not.toHaveBeenCalled()
  })
  it('offers a retry when the study fails', async () => {
    mockParams = { mode: 'day' }
    const refetch = jest.fn()
    mockQ.study = { isError: true, refetch }
    await render(<Reflect />)
    await fireEvent.press(screen.getByText('Try again'))
    expect(refetch).toHaveBeenCalled()
  })
})

describe('Edit profile', () => {
  it('saves the new name, refreshes and goes back', async () => {
    await render(<EditProfile />)
    expect(screen.getByDisplayValue('Ruth')).toBeTruthy()
    await fireEvent.changeText(screen.getByDisplayValue('Ruth'), 'Naomi')
    await fireEvent.press(screen.getByText('Save'))
    await waitFor(() => expect(mockBack).toHaveBeenCalled())
    expect(mockUpdateProfile).toHaveBeenCalledWith('u1', { display_name: 'Naomi' })
    expect(mockRefreshProfile).toHaveBeenCalled()
  })
  it('alerts when saving fails and stays on the screen', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    mockUpdateProfile.mockRejectedValue(new Error('offline'))
    await render(<EditProfile />)
    await fireEvent.changeText(screen.getByDisplayValue('Ruth'), 'Naomi')
    await fireEvent.press(screen.getByText('Save'))
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not save', 'offline'))
    expect(mockBack).not.toHaveBeenCalled()
  })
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

describe('Verse reflections', () => {
  beforeEach(() => {
    mockParams = { book: 'JHN', chapter: '15', verse: '4' }
    mockQ.chapter = { data: { verses: [{ verse: 4, text: 'Abide in me.' }] }, isPending: false }
  })
  it('shows the verse and its reflections, and opens the composer', async () => {
    mockQ.reflections = {
      data: [
        { id: 'r1', verse: 4, body: 'Stay' },
        { id: 'r2', verse: 5, body: 'Other' },
      ],
      isPending: false,
      isSuccess: true,
    }
    await render(<VerseReflections />)
    expect(screen.getByText('Abide in me.')).toBeTruthy()
    expect(screen.getByText('Stay')).toBeTruthy()
    expect(screen.queryByText('Other')).toBeNull()
    await fireEvent.press(screen.getByText('Add your reflection'))
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reflect',
      params: { mode: 'verse', book: 'JHN', chapter: '15', verse: '4' },
    })
  })
  it('shows the empty line when there are none', async () => {
    mockQ.reflections = { data: [], isPending: false, isSuccess: true }
    await render(<VerseReflections />)
    expect(screen.getByText('No reflections on this verse yet.')).toBeTruthy()
  })
  it('shows neither list nor empty line while loading', async () => {
    mockQ.reflections = { isPending: true, isSuccess: false }
    mockQ.chapter = { isPending: true }
    await render(<VerseReflections />)
    expect(screen.queryByText('No reflections on this verse yet.')).toBeNull()
  })
  it('does not claim "none yet" when loading failed', async () => {
    mockQ.reflections = { isPending: false, isError: true, isSuccess: false }
    await render(<VerseReflections />)
    expect(screen.queryByText('No reflections on this verse yet.')).toBeNull()
  })
})

describe('Prayer request', () => {
  it('shares a request and goes back', async () => {
    mockMutate.mockImplementation((_b, o) => (o as { onSuccess: () => void }).onSuccess())
    await render(<PrayerRequest />)
    await fireEvent.changeText(screen.getByPlaceholderText('Please pray for…'), 'My family')
    await fireEvent.press(screen.getByText('Share request'))
    expect(mockMutate).toHaveBeenCalledWith('My family', expect.anything())
    expect(mockBack).toHaveBeenCalled()
  })
  it('does not submit an empty request', async () => {
    await render(<PrayerRequest />)
    await fireEvent.press(screen.getByText('Share request'))
    expect(mockMutate).not.toHaveBeenCalled()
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
