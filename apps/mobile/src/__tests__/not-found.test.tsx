import { describe, expect, it, jest } from '@jest/globals'
import { render } from '@testing-library/react-native'
import NotFound from '../app/+not-found'

let mockPath = '/onboarding/zzz'
jest.mock('expo-router', () => {
  const { Text } = require('react-native')
  return { usePathname: () => mockPath, Redirect: ({ href }: { href: string }) => <Text>redirect:{href}</Text> }
})

describe('+not-found', () => {
  it('redirects an unknown URL such as /onboarding/zzz to the root', async () => {
    const { getByText } = await render(<NotFound />)
    expect(getByText('redirect:/')).toBeTruthy()
  })

  it.each([
    ['the old season page', '/season-event', '/quests?tab=season'],
    ['the old page of gifts', '/seeds', '/pasture'],
  ])('sends %s to where it is now', async (_page, path, to) => {
    mockPath = path
    const { getByText } = await render(<NotFound />)
    expect(getByText(`redirect:${to}`)).toBeTruthy()
  })
})
