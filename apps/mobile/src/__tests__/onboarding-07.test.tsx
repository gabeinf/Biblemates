// Screen test for 7 · Make your sheep. Lives outside app/ so expo-router doesn't treat it as a route.
import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import YourSheep from '../app/(auth)/onboarding/7'
import { getMyLook } from '../lib/look-store'

const mockGoNext = jest.fn<() => void>()
jest.mock('../hooks/use-onboarding', () => ({
  useOnboardingNav: () => ({ step: 7, goNext: mockGoNext, goBack: jest.fn() }),
}))

describe('7 · Make your sheep', () => {
  it('needs a name, then saves the look on the device and moves on', async () => {
    await render(<YourSheep />)
    await fireEvent.press(screen.getByText('That’s me!'))
    expect(mockGoNext).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByText('Wool'))
    await fireEvent.press(screen.getByLabelText('Mocha'))
    await fireEvent.changeText(screen.getByLabelText('Sheep name'), 'Biscuit')
    await fireEvent.press(screen.getByText('That’s me!'))
    expect(mockGoNext).toHaveBeenCalledTimes(1)
    expect(getMyLook()).toMatchObject({ name: 'Biscuit', wool: 'mocha' })
  })
})
