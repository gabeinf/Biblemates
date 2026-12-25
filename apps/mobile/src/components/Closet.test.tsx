import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { BackHandler, Platform } from 'react-native'
import ClosetScreen from '../app/(main)/sheep-creator'
import { noteClothes } from '../lib/closet'
import { adoptRemoteLook, getMyLook, markLookSynced, setMyLook } from '../lib/look-store'
import { DEFAULT_LOOK } from '../lib/sheepLook'
import { Closet, useCloset } from './Closet'

const mockBack = jest.fn()
const mockReplace = jest.fn()
let mockHistory = true
let mockFocused = true
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: () => mockBack(),
    replace: (to: string) => mockReplace(to),
    canGoBack: () => mockHistory,
  }),
  useIsFocused: () => mockFocused,
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('./ui/LambView', () => ({
  LambView: ({ look }: { look: object }) =>
    jest.requireActual<typeof import('react')>('react').createElement('View', {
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
  mockHistory = mockFocused = true
  noteClothes(null) // a server without the shop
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
  const card = (name: string) => screen.queryByRole('header', { name })
  beforeEach(() => noteClothes({ have: ['wool:cream', 'neck:bow'], free: false }))

  it('shows a lock and its price; a tap says who has it, and picks nothing', async () => {
    await render(<ClosetScreen />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Hats' }))
    const tile = screen.getByRole('button', { name: 'Crown, locked, 10,000 coins' })
    expect(screen.getByText('10,000')).toBeTruthy()
    await fireEvent.press(tile)
    await fireEvent.press(tile)
    expect(wears()).toMatchObject({ hat: 'none' })
    expect(card('Tabitha has the gold crown.')).toBeTruthy()
    expect(screen.getByText('Her clothes shop is in town.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ride to town' })).toBeNull() // the cart is not here
    jest.useFakeTimers()
    await press('OK')
    await act(async () => void jest.advanceTimersByTime(300))
    jest.useRealTimers()
    expect(card('Tabitha has the gold crown.')).toBeNull()
    await press('Halo, locked')
    expect(card('Nobody sells the halo.')).toBeTruthy()
    await press('OK')
    await press('Close')
    expect(mockBack).toHaveBeenCalledTimes(1) // nothing was picked, so nothing is asked
  })

  it('is no surprise either', async () => {
    await render(<ClosetScreen />)
    await press('Surprise me')
    const { wool } = DEFAULT_LOOK
    expect(wears()).toMatchObject({ wool, hat: 'none', glasses: 'none' })
    expect(['none', 'bow']).toContain((wears() as { neck: string }).neck)
  })

  it('becomes yours in the open closet when the server says so', async () => {
    await render(<ClosetScreen />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Neck' }))
    expect(screen.getByRole('button', { name: 'Scarf, locked, 650 coins' })).toBeTruthy()
    await act(async () => noteClothes({ have: ['neck:scarf'], free: false }))
    await press('Scarf')
    expect(wears()).toMatchObject({ neck: 'scarf' })
  })

  it('comes off what is being tried on too, and cannot be saved', async () => {
    noteClothes(null)
    await render(<ClosetScreen />)
    await crown()
    await act(async () => noteClothes({ have: ['wool:cream'], free: false })) // the shop opens just now
    expect(wears()).toMatchObject({ hat: 'none' })
    await press('Save')
    expect(getMyLook().hat).toBe('none')
  })

  it('does not exist before the shop does: everything is yours', async () => {
    noteClothes(null)
    await render(<ClosetScreen />)
    await crown()
    expect(screen.queryAllByTestId('tile-lock')).toHaveLength(0)
    expect(wears()).toMatchObject({ hat: 'crown' })
  })

  it('takes the player to town after the question about a new look, never before', async () => {
    const ride = jest.fn()
    const leave = jest.fn()
    const Home = () => <Closet closet={useCloset(leave)} inSheet ride={ride} />
    await render(<Home />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Neck' }))
    await press('Bow')
    await press('Bell, locked, 2,500 coins')
    await press('Ride to town')
    expect(question()).toBeTruthy()
    expect(ride).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByLabelText('Close', { exact: true, hidden: true } as never))
    expect(ride).not.toHaveBeenCalled() // stayed after all
    await press('Bell, locked, 2,500 coins')
    await press('Ride to town')
    await press('Keep it')
    expect(getMyLook().neck).toBe('bow')
    expect(leave).toHaveBeenCalledTimes(1)
    expect(ride).toHaveBeenCalledTimes(1)
  })

  it('says when her shop is closed for the night', async () => {
    const Home = () => <Closet closet={useCloset(jest.fn())} inSheet shut />
    await render(<Home />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Glasses' }))
    await press('Round, locked, 220 coins')
    expect(screen.getByText('Her clothes shop is in town. It opens at 6 AM.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ride to town' })).toBeNull()
  })
})

describe('Tabitha’s gift', () => {
  it('is mentioned by the sheep while it waits, for a moment', async () => {
    jest.useFakeTimers()
    noteClothes({ have: ['wool:cream'], free: true })
    await render(<ClosetScreen />)
    expect(screen.getByText('Tabitha has a gift waiting!')).toBeTruthy()
    await act(async () => void jest.advanceTimersByTime(5100))
    expect(screen.queryByTestId('creator-bubble')).toBeNull()
    jest.useRealTimers()
  })
  it('is not, once it is taken', async () => {
    noteClothes({ have: ['wool:cream', 'neck:bow'], free: false })
    await render(<ClosetScreen />)
    expect(screen.queryByTestId('creator-bubble')).toBeNull()
  })
})
