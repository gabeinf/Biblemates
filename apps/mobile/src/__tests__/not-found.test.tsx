import { describe, expect, it, jest } from '@jest/globals'
import { render } from '@testing-library/react-native'
import NotFound from '../app/+not-found'

let mockPath = '/onboarding/zzz'
let mockParams = {}
jest.mock('expo-router', () => {
  const { Text } = require('react-native')
  return {
    usePathname: () => mockPath,
    useGlobalSearchParams: () => mockParams,
    Redirect: ({ href }: { href: unknown }) => (
      <Text>redirect:{typeof href === 'string' ? href : JSON.stringify(href)}</Text>
    ),
  }
})

describe('+not-found', () => {
  it.each(['/onboarding/zzz', '/onboarding/14', '/paywall'])('redirects %s to the root, which is Today once signed in', async (path) => {
    mockPath = path
    const { getByText } = await render(<NotFound />)
    expect(getByText('redirect:/')).toBeTruthy()
  })

  it.each([
    ['the old season page', '/season-event', '/quests?tab=season'],
    ['the old page of gifts', '/seeds', '/pasture'],
    ['the old guided study', '/guided', '/session?id=read&of=study'],
    ['the old prayer form', '/prayer', '/circle'],
    ['the old Bible', '/bible', '/reader'],
    ['the old reflection form', '/reflect', '/notes?tab=reflections'],
    ['the reflections on a verse', '/verse-reflections', '/notes?tab=reflections'],
  ])('sends %s to where it is now', async (_page, path, to) => {
    mockPath = path
    const { getByText } = await render(<NotFound />)
    expect(getByText(`redirect:${to}`)).toBeTruthy()
  })

  it('keeps the passage of an old Bible link', async () => {
    mockPath = '/bible'
    mockParams = { book: 'JHN', chapter: '3', verse: '16' }
    const { getByText } = await render(<NotFound />)
    expect(
      getByText(`redirect:${JSON.stringify({ pathname: '/reader', params: mockParams })}`),
    ).toBeTruthy()
  })
})
