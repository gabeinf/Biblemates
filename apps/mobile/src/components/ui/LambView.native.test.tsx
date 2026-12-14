import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import { failure } from '../../../jest.rive'
import { LambView } from './LambView.native'

let mockReduce = false
jest.mock('react-native-reanimated', () => ({
  ...(
    jest.requireActual('../../../jest.reanimated') as { reanimatedStub: () => object }
  ).reanimatedStub(),
  useReducedMotion: () => mockReduce,
}))

describe('native LambView', () => {
  it('plays the Rive sheep on the front view', async () => {
    mockReduce = false
    failure.error = null
    await render(<LambView view="front" />)
    expect(screen.getByTestId('rive-view')).toBeTruthy()
  })

  it.each([
    ['reduce-motion', 'front', true, null],
    ['side view', 'side', false, null],
    ['a failed load', 'front', false, new Error('bad riv')],
  ] as const)('renders static art for %s', async (_n, view, reduce, error) => {
    mockReduce = reduce
    failure.error = error
    await render(<LambView view={view} />)
    expect(screen.queryByTestId('rive-view')).toBeNull()
    expect(screen.getByLabelText('A lamb')).toBeTruthy()
    failure.error = null
  })
})
