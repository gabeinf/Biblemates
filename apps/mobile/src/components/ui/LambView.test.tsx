import { describe, expect, it, jest } from '@jest/globals'
import { render, act } from '@testing-library/react-native'
import { createRef } from 'react'
import { LambView, type LambHandle } from './LambView'

const mockY = { value: 0 }
let mockReduce = false
jest.mock('react-native-reanimated', () => ({
  ...(
    jest.requireActual('../../../jest.reanimated') as { reanimatedStub: () => object }
  ).reanimatedStub(),
  useReducedMotion: () => mockReduce,
  useSharedValue: () => mockY,
  withSequence: (...v: unknown[]) => v[0],
}))

describe('LambView pet', () => {
  it.each([
    [false, -12],
    [true, 0],
  ])('reduceMotion=%s -> hop target %s', async (reduce, expected) => {
    mockReduce = reduce
    mockY.value = 0
    const ref = createRef<LambHandle>()
    await render(<LambView view="front" petRef={ref} />)
    act(() => ref.current?.pet())
    expect(mockY.value).toBe(expected)
  })
})
