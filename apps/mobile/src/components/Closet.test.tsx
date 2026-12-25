import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { BackHandler, Platform } from 'react-native'
import ClosetScreen from '../app/(main)/sheep-creator'
import { adoptRemoteLook, getMyLook, markLookSynced, setMyLook } from '../lib/look-store'
import { DEFAULT_LOOK } from '../lib/sheepLook'

const mockBack = jest.fn()
const mockReplace = jest.fn()
let mockHistory = true
let mockFocused = true
let mockOwned = true
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: () => mockBack(),
    replace: (to: string) => mockReplace(to),
    canGoBack: () => mockHistory,
  }),
  useIsFocused: () => mockFocused,
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../lib/closet', () => ({
  ...jest.requireActual<typeof import('../lib/closet')>('../lib/closet'),
  owns: (_: string, id: string) => mockOwned || id === 'none',
}))
jest.mock('./ui/LambView', () => ({
  LambView: ({ look }: { look: object }) =>
    jest
      .requireActual<typeof import('react')>('react')
      .createElement('View', {
        testID: 'sheep',
        accessibilityValue: { text: JSON.stringify(look) },
      }),
}))

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const wears = () =>
  JSON.parse(screen.getByTestId('sheep').props.accessibilityValue.text as string) as object
const crown = async () => {
  await fireEvent.press(screen.getByRole('tab', { name: 'Hats' }))
  await press('Crown')
}
const question = () => screen.queryByRole('header', { name: 'Keep your new look?' })

beforeEach(() => {
  jest.clearAllMocks()
  mockHistory = mockFocused = mockOwned = true
  setMyLook(DEFAULT_LOOK)
  markLookSynced(getMyLook())
})

describe('the closet', () => {
  it('has every category; a pick shows at once and is kept only by Save', async () => {
    await render(<ClosetScreen />)
    for (const name of ['Wool', 'Face', 'Cheeks', 'Hats', 'Glasses', 'Neck', 'Backdrop'])
      expect(screen.getByRole('tab', { name })).toBeTruthy()
    await crown()
    expect(wears()).toMatchObject({ hat: 'crown' })
    expect(getMyLook().hat).toBe('none')
    await press('Gender')
    await fireEvent.changeText(screen.getByLabelText('Sheep name'), 'Clover')
    const save = screen.getByRole('button', { name: 'Save' })
    await fireEvent.press(save)
    await fireEvent.press(save) // a double tap leaves one screen, not two
    expect(getMyLook()).toMatchObject({ hat: 'crown', lashes: true, blush: 'pink', name: 'Clover' })
    expect(mockBack).toHaveBeenCalledTimes(1)
  })

  it('closes at once with nothing new, even after a double tap', async () => {
    await render(<ClosetScreen />)
    const x = screen.getByRole('button', { name: 'Close' })
    await fireEvent.press(x)
    await fireEvent.press(x)
    expect(mockBack).toHaveBeenCalledTimes(1)
    expect(question()).toBeNull()
  })

  it('asks before it drops a new look: put it back', async () => {
    await render(<ClosetScreen />)
    await crown()
    await press('Close')
    expect(question()).toBeTruthy()
    expect(mockBack).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('link', { name: 'Put it back' }))
    expect(getMyLook()).toEqual(DEFAULT_LOOK)
    expect(wears()).toMatchObject({ hat: 'none' })
    expect(mockBack).toHaveBeenCalledTimes(1)
  })

  it('asks before it drops a new look: keep it', async () => {
    await render(<ClosetScreen />)
    await crown()
    await press('Close')
    await press('Keep it')
    expect(getMyLook().hat).toBe('crown')
    expect(mockBack).toHaveBeenCalledTimes(1)
  })

  it('does not ask about a look that was picked and unpicked', async () => {
    await render(<ClosetScreen />)
    await crown()
    await press('None')
    await fireEvent.changeText(screen.getByLabelText('Sheep name'), '  ')
    await press('Close')
    expect(question()).toBeNull()
    expect(mockBack).toHaveBeenCalledTimes(1)
  })

  it('goes to Today when there is nothing to go back to', async () => {
    mockHistory = false
    await render(<ClosetScreen />)
    await press('Close')
    expect(mockReplace).toHaveBeenCalledWith('/today')
    expect(mockBack).not.toHaveBeenCalled()
  })

  it('takes the question along when another screen comes in front', async () => {
    const { rerender } = await render(<ClosetScreen />)
    await crown()
    await press('Close')
    mockFocused = false
    jest.useFakeTimers()
    await rerender(<ClosetScreen />)
    await act(async () => void jest.advanceTimersByTime(300))
    jest.useRealTimers()
    expect(question()).toBeNull()
  })

  it('shows a look that arrives from the server late, and is not in its way', async () => {
    await render(<ClosetScreen />)
    await act(async () => adoptRemoteLook({ ...DEFAULT_LOOK, neck: 'bell' }))
    expect(wears()).toMatchObject({ neck: 'bell' })
    await press('Save')
    expect(getMyLook().neck).toBe('bell')
  })

  it('answers Android’s back like Close, and lets go of it when it is gone', async () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android')
    let back: (() => unknown) | undefined
    const listen = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, f) => {
      back = f as () => unknown
      return { remove: () => void (back = undefined) }
    })
    const { unmount } = await render(<ClosetScreen />)
    await crown()
    await act(async () => void expect(back!()).toBe(true))
    expect(question()).toBeTruthy()
    await fireEvent.press(screen.getByRole('link', { name: 'Put it back' }))
    expect(mockBack).toHaveBeenCalledTimes(1)
    await unmount()
    expect(back).toBeUndefined()
    listen.mockRestore()
    os.restore()
  })
})

describe('a tile that is not yours', () => {
  it('shows a lock and its price, and cannot be picked', async () => {
    mockOwned = false
    await render(<ClosetScreen />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Hats' }))
    const tile = screen.getByRole('button', { name: 'Crown, locked, 7,000 coins' })
    expect(screen.getByText('7,000')).toBeTruthy()
    expect(tile).toBeDisabled()
    await fireEvent.press(tile)
    expect(wears()).toMatchObject({ hat: 'none' })
    expect(screen.getByRole('button', { name: 'Halo, locked' })).toBeTruthy() // never for sale
    expect(screen.getByRole('button', { name: 'None' })).toBeEnabled()
  })

  it('is no surprise either', async () => {
    mockOwned = false
    await render(<ClosetScreen />)
    for (let i = 0; i < 12; i++) await press('Surprise me')
    const { wool, skin, ring } = DEFAULT_LOOK
    expect(wears()).toMatchObject({ wool, skin, ring, hat: 'none', glasses: 'none', neck: 'none' })
  })

  it('does not exist yet: everything is yours', () => {
    const { owns } = jest.requireActual<typeof import('../lib/closet')>('../lib/closet')
    expect(owns('hat', 'crown')).toBe(true)
  })
})
