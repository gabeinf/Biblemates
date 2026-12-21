import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { NoCircle } from './NoCircle'

jest.mock('../../hooks/queries', () => ({
  useCreateCircle: () => ({ mutate: jest.fn(), isPending: false, error: null }),
  useJoinCircle: () => ({ mutate: jest.fn(), isPending: false, error: null }),
}))
jest.mock('../ui/LambView', () => ({ LambView: () => null }))

describe('NoCircle', () => {
  it('offers to start a circle or join one with a code, for a player who signed up alone', async () => {
    await render(<NoCircle />)
    expect(screen.getByText('Walk with a circle')).toBeTruthy()
    await fireEvent.press(screen.getByText('I have an invite code'))
    expect(screen.getByText('Join circle')).toBeTruthy()
  })
})
