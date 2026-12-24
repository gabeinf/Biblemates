import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ErrorBoundary as PastureBoundary } from '../app/(main)/(tabs)/pasture'
import { ErrorBoundary as StudyBoundary } from '../app/(main)/(tabs)/study'
import { ErrorBoundary as TodayBoundary } from '../app/(main)/(tabs)/today'

let mockMood: string | undefined
jest.mock('./ui/LambView', () => ({
  LambView: ({ mood }: { mood?: string }) => {
    mockMood = mood
    return null
  },
}))
jest.mock('expo-router', () => ({ useRouter: () => ({}), useFocusEffect: () => {} }))
jest.mock('../hooks/queries', () => ({}))
jest.mock('../hooks/use-auth-context', () => ({}))
jest.mock('../hooks/use-pasture', () => ({}))

describe('tab ErrorBoundary exports', () => {
  it.each([
    ['today', TodayBoundary],
    ['pasture', PastureBoundary],
    ['study', StudyBoundary],
  ])('%s renders a retry state that calls retry', async (_name, Boundary) => {
    const retry = jest.fn(async () => {})
    await render(<Boundary error={new Error('boom')} retry={retry} />)
    await fireEvent.press(screen.getByText('Try again'))
    expect(retry).toHaveBeenCalledTimes(1)
    expect(mockMood).toBe('sad')
  })
})
