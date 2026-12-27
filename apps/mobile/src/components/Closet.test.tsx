import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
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

/** These and no others: an answer by itself only ever adds. */
const only = (clothes: Parameters<typeof noteClothes>[0]) => {
  noteClothes(null)
  noteClothes(clothes)
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const wears = () =>
  JSON.parse(screen.getByTestId('sheep').props.accessibilityValue.text as string) as object
const crown = async () => {
  await fireEvent.press(screen.getByRole('tab', { name: 'Hats' }))
  await press('Crown')
}
const tabs = () =>
  screen.getAllByRole('tab').map((t) => within(t).getByText(/./).props.children as string)
const tiles = () =>
  within(screen.getByTestId('creator-tiles'))
    .getAllByRole('button')
    .map((t) => t.props.accessibilityLabel as string)
const question = () => screen.queryByRole('header', { name: 'Keep your new look?' })

beforeEach(() => {
  jest.clearAllMocks()
  mockHistory = mockFocused = true
  only({ have: ['wool:cream', 'hat:crown'], free: false })
  setMyLook(DEFAULT_LOOK)
  markLookSynced(getMyLook())
})

describe('the closet', () => {
  it('has a category for every kind that is there, and no backdrop; a pick shows at once and is kept only by Save', async () => {
    await render(<ClosetScreen />)
    expect(tabs()).toEqual(['Wool', 'Face', 'Cheeks', 'Hats'])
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
    await act(async () => adoptRemoteLook({ ...DEFAULT_LOOK, hat: 'crown' }))
    expect(wears()).toMatchObject({ hat: 'crown' })
    await press('Save')
    expect(getMyLook().hat).toBe('crown')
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

describe('what is not yours', () => {
  it('is not shown to a new player: only the maker’s choices are', async () => {
    only({ have: ['wool:cream'], free: false })
    await render(<ClosetScreen />)
    expect(tabs()).toEqual(['Wool', 'Face', 'Cheeks'])
    expect(tiles()).toEqual(['Cream'])
    expect(screen.queryByText('Tabitha sells clothes in town.')).toBeNull() // no way there from here
  })

  it('nor while the server has not answered; what the sheep wears stays on, and shows', async () => {
    noteClothes(null)
    setMyLook({ ...DEFAULT_LOOK, hat: 'crown' })
    await render(<ClosetScreen />)
    expect(tabs()).toEqual(['Wool', 'Face', 'Cheeks', 'Hats'])
    await fireEvent.press(screen.getByRole('tab', { name: 'Hats' }))
    expect(tiles()).toEqual(['None', 'Crown'])
    expect(wears()).toMatchObject({ hat: 'crown' })
    await press('None')
    await press('Crown') // and back again
    await press('Save')
    expect(getMyLook().hat).toBe('crown')
  })

  it('is no surprise either', async () => {
    only({ have: ['wool:cream', 'neck:bow'], free: false })
    await render(<ClosetScreen />)
    for (let i = 0; i < 12; i++) await press('Surprise me')
    expect(wears()).toMatchObject({ wool: DEFAULT_LOOK.wool, hat: 'none', glasses: 'none' })
    expect(['none', 'bow']).toContain((wears() as { neck: string }).neck)
  })

  it('appears in the open closet when the server says it is yours', async () => {
    only({ have: ['wool:cream'], free: false })
    await render(<ClosetScreen />)
    await act(async () => noteClothes({ have: ['wool:cream', 'neck:scarf'], free: false }))
    await fireEvent.press(screen.getByRole('tab', { name: 'Neck' }))
    expect(tiles()).toEqual(['None', 'Scarf'])
    await press('Scarf')
    expect(wears()).toMatchObject({ neck: 'scarf' })
  })

  it('comes off what is being tried on, its category goes, and it cannot be saved', async () => {
    only({ have: ['wool:cream', 'hat:crown'], free: false, due: ['hat:crown'] })
    await render(<ClosetScreen />)
    await crown()
    await act(async () => noteClothes({ have: ['wool:cream'], free: false, due: [] })) // refused
    expect(wears()).toMatchObject({ hat: 'none' })
    expect(tabs()).toEqual(['Wool', 'Face', 'Cheeks'])
    expect(tiles()).toEqual(['Cream'])
    await press('Save')
    expect(getMyLook().hat).toBe('none')
  })

  it('is at Tabitha’s: the visit comes after the question about a new look, never before', async () => {
    const ride = jest.fn()
    const leave = jest.fn()
    const Home = () => <Closet closet={useCloset(leave)} inSheet ride={ride} />
    await render(<Home />)
    expect(screen.getByText('Tabitha sells clothes in town.')).toBeTruthy()
    await crown()
    await press('Visit')
    expect(question()).toBeTruthy()
    expect(ride).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByLabelText('Close', { exact: true, hidden: true } as never))
    expect(ride).not.toHaveBeenCalled() // stayed after all
    await press('Visit')
    await press('Keep it')
    expect(getMyLook().hat).toBe('crown')
    expect(leave).toHaveBeenCalledTimes(1)
    expect(ride).toHaveBeenCalledTimes(1)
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
