import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import { CIRCLE_FULL } from '../../lib/invite-code'
import { clearWelcome, setWelcome } from '../../lib/welcome-store'

jest.mock('../CircleChooser', () => ({ CircleChooser: () => null }))
jest.mock('../ui', () => ({
  LambView: () => null,
  Muted: jest.requireActual<typeof import('react-native')>('react-native').Text,
}))

import { NoCircle } from './NoCircle'

afterEach(clearWelcome)

describe('the Circle tab without a circle', () => {
  it('invites to one', async () => {
    await render(<NoCircle />)
    expect(screen.getByText(/Start a circle, or join one/)).toBeTruthy()
  })
  it('says why there is none when theirs filled up during the sign-up', async () => {
    setWelcome('Ruth', true)
    await render(<NoCircle />)
    expect(screen.getByText(CIRCLE_FULL)).toBeTruthy()
  })
})
