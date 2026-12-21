import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { DEFAULT_LOOK } from '../lib/sheepLook'
import { SheepCreator } from './SheepCreator'

describe('SheepCreator', () => {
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
})
