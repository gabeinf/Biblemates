import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { StyleSheet, useWindowDimensions } from 'react-native'
import { render, screen } from '@testing-library/react-native'
import { MAX_TEXT_SCALE, Txt } from './parts'

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}))
const mockDims = useWindowDimensions as unknown as jest.Mock<() => unknown>
const dims = (fontScale: number) =>
  mockDims.mockReturnValue({ width: 299, height: 647, scale: 1, fontScale })

afterEach(() => {
  mockDims.mockReset()
})

describe('Txt', () => {
  it('lets system text scale up to 130% and no further', async () => {
    dims(1)
    await render(
      <Txt size={11} color="#000" testID="t">
        hello
      </Txt>,
    )
    expect(screen.getByTestId('t').props.maxFontSizeMultiplier).toBe(MAX_TEXT_SCALE)
    expect(MAX_TEXT_SCALE).toBe(1.3)
  })

  it.each([
    [1, 13],
    [1.3, 16.9],
    [2, 16.9], // capped: a 200% system setting still gets the 130% line height
  ])('grows the line height with the text at font scale %s', async (fontScale, expected) => {
    dims(fontScale)
    await render(
      <Txt size={11} lineHeight={13} color="#000" testID="t">
        two lines of text
      </Txt>,
    )
    expect(StyleSheet.flatten(screen.getByTestId('t').props.style).lineHeight).toBeCloseTo(
      expected,
      5,
    )
  })

  it('shrinks back to fit a fixed box when asked to', async () => {
    dims(1.3)
    await render(
      <Txt size={11} fit numberOfLines={2} color="#000" testID="t">
        a long title
      </Txt>,
    )
    const t = screen.getByTestId('t')
    expect(t.props.adjustsFontSizeToFit).toBe(true)
    expect(t.props.minimumFontScale).toBeCloseTo(1 / 1.3, 5)
  })
})
