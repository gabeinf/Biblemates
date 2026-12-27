// "You are no longer in this circle." and "You now look after the circle.": told once, over a tab, when nothing else has the screen.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { CircleNews } from '../components/circle/CircleNews'
import { getHeld, useHold } from '../lib/moments'

let mockPath = '/today'
let mockCircle: object | null = null
let mockNews: { data: { kind: string } | null; error: { code: string; message: string } | null }
const mockSeen = jest.fn(() => ({ data: null, error: null }))
const mockNavigate = jest.fn()

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  usePathname: () => mockPath,
}))
jest.mock('../components/pasture/store', () => ({ busy: () => false, useUi: () => false }))
jest.mock('../services/notifications', () => ({}))
jest.mock('../hooks/use-paywall', () => ({}))
jest.mock('../hooks/use-auth-context', () => ({
  useAuthContext: () => ({ userId: 'u1' }),
  useUserId: () => 'u1',
}))
jest.mock('../lib/supabase', () => {
  const query = (answer: () => object) => {
    const q: Record<string, unknown> = {
      eq: () => q,
      maybeSingle: async () => answer(),
      then: (ok: (v: object) => void) => ok(answer()),
    }
    return q
  }
  return {
    supabase: {
      from: (table: string) => ({
        select: () =>
          query(() =>
            table === 'circle_news'
              ? mockNews
              : { data: mockCircle && { circle: mockCircle }, error: null },
          ),
        update: () => query(() => mockSeen()),
      }),
    },
  }
})

const REMOVED = 'You are no longer in this circle.'
const OWNER = 'You now look after the circle.'
let client: QueryClient
const tree = (blocked = false, more: React.ReactNode = null) => (
  <QueryClientProvider client={client}>
    {more}
    <CircleNews blocked={blocked} />
  </QueryClientProvider>
)
const news = (kind: string | null) => (mockNews = { data: kind ? { kind } : null, error: null })
const settled = () => waitFor(() => expect(client.isFetching()).toBe(0))

beforeEach(() => {
  jest.clearAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  mockPath = '/today'
  mockCircle = null
})

describe('being removed', () => {
  it.each([
    ['Start a circle', 'create'],
    ['Join another', 'join'],
  ])('"%s" leads there, and it is not told again', async (label, start) => {
    news('removed')
    const view = await render(tree())
    expect(await screen.findByText(REMOVED)).toBeTruthy()
    expect(getHeld()).toBe(true) // no other full-screen thing meanwhile
    await fireEvent.press(screen.getByRole('button', { name: label }))
    expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/circle', params: { start } })
    await waitFor(() => expect(screen.queryByText(REMOVED)).toBeNull())
    expect(mockSeen).toHaveBeenCalled()
    expect(getHeld()).toBe(false)
    await view.rerender(tree())
    expect(screen.queryByText(REMOVED)).toBeNull()
  })

  it('back closes it and leads nowhere', async () => {
    news('removed')
    await render(tree())
    await screen.findByText(REMOVED)
    await fireEvent(screen.getByTestId('news-modal'), 'requestClose')
    await waitFor(() => expect(screen.queryByText(REMOVED)).toBeNull())
    expect(mockSeen).toHaveBeenCalled()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('the circle still saved on the device gives way to the news', async () => {
    news('removed')
    client.setQueryData(['circle', 'u1'], { id: 'c1' })
    await render(tree())
    expect(await screen.findByText(REMOVED)).toBeTruthy()
  })
})

it('the new owner is told, with nothing to choose', async () => {
  news('owner')
  mockCircle = { id: 'c1' }
  await render(tree())
  expect(await screen.findByText(OWNER)).toBeTruthy()
  expect(screen.queryByText('Start a circle')).toBeNull()
  await fireEvent.press(screen.getAllByRole('button', { name: 'Close' }).at(-1)!)
  await waitFor(() => expect(screen.queryByText(OWNER)).toBeNull())
  expect(mockSeen).toHaveBeenCalled()
})

describe('waits', () => {
  function Held() {
    useHold(true)
    return null
  }
  it('for a session, a question and whatever has the screen, and then comes', async () => {
    news('removed')
    mockPath = '/session'
    const view = await render(tree())
    await settled()
    expect(screen.queryByText(REMOVED)).toBeNull()
    mockPath = '/circle'
    await view.rerender(tree(true))
    expect(screen.queryByText(REMOVED)).toBeNull()
    await view.rerender(tree(true, <Held />))
    await view.rerender(tree(false, <Held />))
    expect(screen.queryByText(REMOVED)).toBeNull()
    await view.rerender(tree())
    expect(await screen.findByText(REMOVED)).toBeTruthy()
  })
})

it('says nothing without news, or on a server that has none', async () => {
  news(null)
  await render(tree())
  await settled()
  expect(screen.queryByTestId('news-sheet')).toBeNull()
  mockNews = { data: null, error: { code: 'PGRST205', message: 'no table' } }
  await client.invalidateQueries()
  await settled()
  expect(client.getQueryState(['circleNews', 'u1'])?.status).toBe('success')
  expect(screen.queryByTestId('news-sheet')).toBeNull()
})
