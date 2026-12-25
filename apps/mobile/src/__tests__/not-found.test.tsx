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

  it('sends the old season page to the Season tab', async () => {
    mockPath = '/season-event'
    const { getByText } = await render(<NotFound />)
    expect(getByText('redirect:/quests?tab=season')).toBeTruthy()
  })
})
