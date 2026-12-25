import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'
import { GuidedShell } from './GuidedShell'
import { loadGuidedStep } from '../../lib/guided-session'
import type { CircleStudy, StudyDay } from '../../types/db'

const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  },
})

const mockBack = jest.fn()
const mockMark = jest.fn((_day: number) => Promise.resolve())
const mockCelebrate = jest.fn()
const mockReplace = jest.fn()
let mockCanGoBack = true
let mockShared: unknown = null // a server without the shared streak
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace, canGoBack: () => mockCanGoBack }),
}))
jest.mock('../../hooks/queries', () => ({
  useSharedStreak: () => ({ data: mockShared }),
  useMarkDayComplete: () => ({ mutateAsync: mockMark, isPending: false }),
}))
jest.mock('../../lib/celebrations', () => ({
  showCelebration: (...a: unknown[]) => mockCelebrate(...a),
}))
jest.mock('@expo/vector-icons/Ionicons', () => ({ __esModule: true, default: () => null }))
jest.mock('../ui/Chibi', () => ({
  Chibi: ({ sheep }: { sheep?: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    return <Text>{`sheep:${sheep}`}</Text>
  },
}))
// The real step has its own test; here only the shell's flow matters.
jest.mock('./steps/IntroStep', () => ({
  IntroStep: ({ onReady }: { onReady: (r: boolean) => void }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    onReady(true)
    return <Text>Intro</Text>
  },
}))
jest.mock('./steps/ReadStep', () => ({
  ReadStep: ({ onReady }: { onReady: (r: boolean) => void }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    onReady(true)
    return <Text>Read</Text>
  },
}))
jest.mock('./steps/ReflectStep', () => ({
  // Locked until "Done reflecting" is pressed, like the real step before save/skip.
  ReflectStep: ({ onReady }: { onReady: (r: boolean) => void }) => {
    const { Text, Pressable } = jest.requireActual<typeof import('react-native')>('react-native')
    return (
      <Pressable accessibilityRole="button" onPress={() => onReady(true)}>
        <Text>Reflect</Text>
      </Pressable>
    )
  },
}))
jest.mock('./steps/TogetherStep', () => ({
  TogetherStep: ({ onReady }: { onReady: (r: boolean) => void }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    onReady(true)
    return <Text>Together</Text>
  },
}))

const day = { day_number: 2 } as StudyDay
const cs = { id: 'cs1' } as CircleStudy

const continueBtn = (label = 'Continue') => screen.getByRole('button', { name: label })

describe('GuidedShell', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    globalThis.localStorage?.clear()
  })

  it('walks every step, then marks the day complete and celebrates', async () => {
    await render(<GuidedShell day={day} circleStudy={cs} members={[]} />)
    for (const name of ['Intro', 'Read', 'Reflect']) {
      expect(screen.getByText(name)).toBeTruthy()
      if (name === 'Reflect') await fireEvent.press(screen.getByText('Reflect'))
      await fireEvent.press(continueBtn())
    }
    expect(screen.getByText('Together')).toBeTruthy()
    expect(mockMark).not.toHaveBeenCalled()
    await fireEvent.press(continueBtn('Finish'))
    expect(mockMark).toHaveBeenCalledWith(2)
    expect(mockCelebrate).toHaveBeenCalledWith(expect.anything(), 'checkin')
    expect(loadGuidedStep('cs1', 2)).toBe(0)
  })

  it.each([
    ['back where it was opened from', true],
    ['on Today, opened from a link', false],
  ])('with the shared streak it ends %s, and the moment comes there', async (_n, can) => {
    mockShared = { n: 3 }
    mockCanGoBack = can
    await render(<GuidedShell day={day} circleStudy={cs} members={[]} />)
    await fireEvent.press(continueBtn())
    await fireEvent.press(continueBtn())
    await fireEvent.press(screen.getByText('Reflect'))
    await fireEvent.press(continueBtn())
    await fireEvent.press(continueBtn('Finish'))
    mockShared = null
    mockCanGoBack = true
    expect(mockCelebrate).not.toHaveBeenCalled()
    expect(mockBack).toHaveBeenCalledTimes(can ? 1 : 0)
    expect(mockReplace.mock.calls).toEqual(can ? [] : [['/today']])
  })

  it('the sheep thinks on Reflect until it is done, then is proud', async () => {
    await render(<GuidedShell day={day} circleStudy={cs} members={[]} />)
    expect(screen.getByText('sheep:undefined')).toBeTruthy()
    await fireEvent.press(continueBtn())
    await fireEvent.press(continueBtn())
    expect(screen.getByText('sheep:thinking')).toBeTruthy()
    await fireEvent.press(screen.getByText('Reflect'))
    expect(screen.getByText('sheep:proud')).toBeTruthy()
    await fireEvent.press(continueBtn())
    expect(screen.getByText('sheep:proud')).toBeTruthy()
  })

  it('saves the step and resumes from it', async () => {
    const first = await render(<GuidedShell day={day} circleStudy={cs} members={[]} />)
    await fireEvent.press(continueBtn())
    expect(loadGuidedStep('cs1', 2)).toBe(1)
    await first.unmount()
    await render(<GuidedShell day={day} circleStudy={cs} members={[]} />)
    expect(screen.getByText('Read')).toBeTruthy()
  })

  it('close asks first, and only Leave exits', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    await render(<GuidedShell day={day} circleStudy={cs} members={[]} />)
    await fireEvent.press(screen.getByLabelText('Close'))
    expect(mockBack).not.toHaveBeenCalled()
    const buttons = alert.mock.calls[0][2]!
    await act(async () => buttons.find((b) => b.text === 'Leave')!.onPress!())
    expect(mockBack).toHaveBeenCalledTimes(1)
  })
})
