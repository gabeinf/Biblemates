import { act } from '@testing-library/react-native'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { DEFAULT_LOOK, randomOnboardingLook } from '../lib/sheepLook'
import { SheepCreator } from './SheepCreator'

const mockMoods: string[] = []
jest.mock('./ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) => {
    mockMoods.push(mood)
    return require('react').createElement('View', { testID: 'sheep-art', accessibilityLabel: `sheep ${mood}` })
  },
}))

describe('SheepCreator', () => {
  beforeEach(() => {
    mockMoods.length = 0
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  it('app mode: every category, a pick changes the look, gender turns lashes and blush on, Done saves', async () => {
    const onDone = jest.fn()
    await render(<SheepCreator initial={DEFAULT_LOOK} onClose={() => {}} onDone={onDone} />)
    for (const c of ['Wool', 'Face', 'Cheeks', 'Hats', 'Glasses', 'Neck', 'Backdrop']) expect(screen.getByText(c)).toBeTruthy()
    await fireEvent.press(screen.getByText('Hats'))
    await fireEvent.press(screen.getByLabelText('Crown'))
    await fireEvent.press(screen.getByLabelText('Gender'))
    await fireEvent.changeText(screen.getByLabelText('Sheep name'), 'Clover')
    await fireEvent.press(screen.getByText('Done'))
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ hat: 'crown', lashes: true, blush: 'pink', name: 'Clover' }))
  })

  it('onboarding: only wool, face (four skins) and cheeks, a required name, no close button', async () => {
    const onDone = jest.fn()
    await render(<SheepCreator initial={{ ...DEFAULT_LOOK, name: '' }} onboarding onDone={onDone} />)
    expect(screen.queryByText('Hats')).toBeNull()
    expect(screen.queryByLabelText('Close')).toBeNull()
    await fireEvent.press(screen.getByText('Face'))
    expect(screen.getAllByLabelText(/^(Tan|Caramel|Cocoa|Rose)$/)).toHaveLength(4)
    expect(screen.queryByLabelText('Stone')).toBeNull()
    await fireEvent.press(screen.getByText('That’s me!'))
    expect(onDone).not.toHaveBeenCalled()
    await fireEvent.changeText(screen.getByLabelText('Sheep name'), 'Pip')
    await fireEvent.press(screen.getByText('That’s me!'))
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ name: 'Pip' }))
  })

  const WOOLLY = { ...DEFAULT_LOOK, name: '' }

  it('onboarding: starts as Woolly with an empty name; tiles are the first thing under the tabs', async () => {
    await render(<SheepCreator initial={WOOLLY} onboarding onDone={() => {}} />)
    expect(screen.getByLabelText('Sheep name').props.value).toBe('')
    expect(screen.getByLabelText('Cream').props.accessibilityState.selected).toBe(true)
    await fireEvent.press(screen.getByText('Face'))
    expect(screen.getByLabelText('Tan').props.accessibilityState.selected).toBe(true)
    await fireEvent.press(screen.getByText('Cheeks'))
    expect(screen.getByLabelText('Pink').props.accessibilityState.selected).toBe(true)
    // the tile panel is its own scroller, filling the space above the footer
    expect(screen.getByTestId('creator-tiles').props.contentContainerStyle).toMatchObject({ alignContent: 'flex-start' })
  })

  it('onboarding: Surprise me changes only wool, face and cheeks', async () => {
    const onDone = jest.fn()
    const initial = { ...WOOLLY, name: 'Pip', hat: 'crown', glasses: 'round', neck: 'bow', ring: 'berry' } as typeof DEFAULT_LOOK
    await render(<SheepCreator initial={initial} onboarding onDone={onDone} />)
    for (let i = 0; i < 12; i++) await fireEvent.press(screen.getByLabelText('Surprise me'))
    await fireEvent.press(screen.getByText('That’s me!'))
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Pip', hat: 'crown', glasses: 'round', neck: 'bow', ring: 'berry', lashes: false }),
    )
  })

  it('randomOnboardingLook only touches wool, skin (the four onboarding skins) and blush', () => {
    for (let i = 0; i < 40; i++) {
      const base = { ...DEFAULT_LOOK, name: 'Pip', hat: 'crown', glasses: 'sun', neck: 'scarf', ring: 'berry', lashes: i % 2 === 0 } as typeof DEFAULT_LOOK
      const next = randomOnboardingLook(base)
      expect({ ...next, wool: 0, skin: 0, blush: 0 }).toEqual({ ...base, wool: 0, skin: 0, blush: 0 })
      expect(['tan', 'caramel', 'cocoa', 'rose']).toContain(next.skin)
      if (base.lashes) expect(next.blush).not.toBe('none') // the girl variant keeps rosy cheeks
    }
  })

  it('the sheep only plays idle, and smiles for a moment after a pick', async () => {
    await render(<SheepCreator initial={WOOLLY} onboarding onDone={() => {}} />)
    const mood = () => screen.getByTestId('sheep-art').props.accessibilityLabel
    expect(mood()).toBe('sheep idle')
    await fireEvent.press(screen.getByLabelText('Mocha'))
    expect(mood()).toBe('sheep happy')
    await act(async () => void jest.advanceTimersByTime(1500))
    expect(mood()).toBe('sheep idle')
    await act(async () => void jest.advanceTimersByTime(60_000)) // nothing cycles moods on its own
    expect(mood()).toBe('sheep idle')
    expect(new Set(mockMoods)).toEqual(new Set(['idle', 'happy']))
  })

  it('tapping the sheep shows a bubble and no other mood (no peek, no hop)', async () => {
    await render(<SheepCreator initial={WOOLLY} onboarding onDone={() => {}} />)
    await fireEvent.press(screen.getByLabelText(/Tap to say hi/))
    expect(screen.getByTestId('creator-bubble')).toBeTruthy()
    expect(screen.getByTestId('sheep-art').props.accessibilityLabel).toBe('sheep idle')
    await act(async () => void jest.advanceTimersByTime(2000))
    expect(screen.queryByTestId('creator-bubble')).toBeNull()
    expect(new Set(mockMoods)).toEqual(new Set(['idle']))
  })
})
