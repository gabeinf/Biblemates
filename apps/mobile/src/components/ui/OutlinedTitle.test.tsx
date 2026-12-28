import { beforeAll, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { Skia, type SkTypeface } from '@shopify/react-native-skia'
import { loadSkia, titleFont } from '../../../jest.skia'
import { OutlinedTitle } from './OutlinedTitle'

let mockArrives: (face: SkTypeface | null) => void
jest.mock('@shopify/react-native-skia', () => ({
  ...jest.requireActual<{ skiaStub: () => object }>('../../../jest.skia').skiaStub(),
  loadData: () => new Promise((done) => void (mockArrives = done)),
}))
let mockScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 299, height: 647, scale: 2, fontScale: mockScale }),
}))

beforeAll(loadSkia)
const letters = () => StyleSheet.flatten(screen.getByTestId('title-text').props.style)
const box = () => StyleSheet.flatten(screen.getByRole('header').props.style) as { width?: number }

describe('the outlined title', () => {
  it('stands there before its font has come, and until its drawing is on the screen', async () => {
    await render(<OutlinedTitle size={27}>QUESTS</OutlinedTitle>)
    expect(screen.getByRole('header', { name: 'QUESTS' })).toBeTruthy()
    expect(screen.queryByTestId('title-drawing')).toBeNull()
    expect(letters()).toMatchObject({ opacity: 1, fontSize: 27 })

    const data = Skia.Data.fromBytes(titleFont())
    await act(async () => mockArrives(Skia.Typeface.MakeFreeTypeFaceFromData(data)))
    expect(letters().opacity).toBe(1)
    const drawing = screen.getByTestId('title-drawing')
    expect(drawing.props.source.uri).toMatch(/^data:image\/png;base64,.{100}/)
    await fireEvent(drawing, 'load')
    expect(letters().opacity).toBe(0)
  })

  it('grows with larger text up to 130%, and never past the room it has', async () => {
    const { rerender } = await render(<OutlinedTitle size={20}>STUDY</OutlinedTitle>)
    const one = box().width!
    mockScale = 2
    await rerender(<OutlinedTitle size={20}>STUDY</OutlinedTitle>)
    expect(box().width).toBeCloseTo(one * 1.3, 0)
    await rerender(<OutlinedTitle size={21}>1 THESSALONIANS 5, DONE</OutlinedTitle>)
    expect(box().width).toBeCloseTo(275, 0)
    await rerender(
      <OutlinedTitle size={28} maxWidth={90}>
        BARNABY
      </OutlinedTitle>,
    )
    expect(box().width).toBeCloseTo(90, 0)
  })
})
