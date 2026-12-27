// Screen tests for steps 1 to 6 (the peek, the sneak peek, the three lesson screens and the finish), and the signed-out
// run through the lesson. Lives outside app/ so expo-router does not bundle it as a route.
import { Dimensions } from 'react-native'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { getDraft, resetDraftCacheForTests, updateDraft } from '../lib/onboarding-draft'
import { HOLD_MS, VERSE_LINES } from '../lib/onboarding-lesson'
import { setGiftsOn } from '../lib/rewards'
import Peek from '../app/(auth)/onboarding/1'
import SneakPeek from '../app/(auth)/onboarding/2'
import LessonRead from '../app/(auth)/onboarding/3'
import LessonBlanks from '../app/(auth)/onboarding/4'
import LessonSay from '../app/(auth)/onboarding/5'
import LessonDone from '../app/(auth)/onboarding/6'

const mockPush = jest.fn()
const mockDismissTo = jest.fn()
let mockStep = 1
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockPush, dismissTo: mockDismissTo, replace: jest.fn() }),
  // Focus is "mounted" in a test; the real hook also replays the script on every return to the screen.
  useFocusEffect: (cb: () => void | (() => void)) => require('react').useEffect(cb, [cb]),
}))
jest.mock('../hooks/use-onboarding', () => ({
  useOnboardingNav: () => ({
    step: mockStep,
    goNext: (a?: object) => {
      const { nextStep } = require('../lib/onboarding-flow')
      const { getDraft } = require('../lib/onboarding-draft')
      mockPush(`/onboarding/${nextStep(mockStep, getDraft().path)}`, a)
    },
    goBack: jest.fn(),
  }),
}))
jest.mock('../components/ui/haptics', () => ({ haptic: { success: jest.fn(), tap: jest.fn() } }))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) =>
    require('react').createElement('View', { testID: 'sheep-art', accessibilityLabel: `sheep ${mood}` }),
}))
const mockFeedback = jest.fn()
jest.mock('../lib/session-feedback', () => ({ feedback: (e: string) => mockFeedback(e) }))
let mockHoldCompletes = false
jest.mock('react-native-reanimated', () => ({
  ...require('../../jest.reanimated').reanimatedStub(),
  // A hold that runs its full time: the completion callback fires at once.
  withTiming: (v: number, _o: unknown, cb?: (fin: boolean) => void) => {
    if (mockHoldCompletes && cb) cb(true)
    return v
  },
}))

/** One card plus the gap, on the 299-wide design frame. */
const CARD = (Dimensions.get('window').width / 299) * 253
const mood = () => screen.getByTestId('sheep-art').props.accessibilityLabel as string
const say = () => screen.getByTestId('sheep-say').props.accessibilityLabel as string
const advance = (ms: number) => act(async () => void jest.advanceTimersByTime(ms))

beforeEach(() => {
  jest.useFakeTimers()
  resetDraftCacheForTests()
  mockPush.mockClear()
  mockDismissTo.mockClear()
  mockHoldCompletes = false
})
afterEach(() => {
  jest.useRealTimers()
})

describe('1 · Peek', () => {
  beforeEach(() => {
    mockStep = 1
  })

  it('the sheep peeks, calls out, then introduces itself and offers "Hi, Woolly!"', async () => {
    await render(<Peek />)
    expect(say()).toBe('Sheep says: …psst.')
    expect(mood()).toBe('sheep peek')
    await advance(1400)
    expect(say()).toBe('Sheep says: Baa! Over here!')
    expect(mood()).toBe('sheep happy')
    expect(screen.getByTestId('hi').props.accessibilityState.disabled).toBe(true)
    await advance(1600)
    expect(say()).toMatch(/I’m Woolly.*Welcome to Biblemates!/)
    expect(screen.getByTestId('hi').props.accessibilityState.disabled).toBe(false)
    await fireEvent.press(screen.getByText('Hi, Woolly!'))
    expect(mockPush).toHaveBeenCalledWith('/onboarding/2', undefined)
  })

  it('has a way out for people who already have an account, right away', async () => {
    await render(<Peek />)
    await fireEvent.press(screen.getByText('I already have an account'))
    expect(mockPush).toHaveBeenCalledWith('/sign-in')
    expect(screen.queryByText('I have an invite code')).toBeNull() // the code has its own step now (8, then 11)
  })

  it('stops its timers when the screen goes away', async () => {
    const setT = jest.spyOn(globalThis, 'setTimeout')
    const clearT = jest.spyOn(globalThis, 'clearTimeout')
    const view = await render(<Peek />)
    const mine = setT.mock.calls.filter((c) => [1300, 2900, 5200].includes(c[1] as number)).length
    expect(mine).toBe(3)
    await view.unmount()
    expect(clearT).toHaveBeenCalledTimes(mine)
  })
})

describe('2 · Sneak peek', () => {
  beforeEach(() => {
    mockStep = 2
  })

  it('shows the three cards and the sheep comments as the deck is swiped', async () => {
    await render(<SneakPeek />)
    expect(screen.getByTestId('peek-card-path')).toBeTruthy()
    expect(screen.getByTestId('peek-card-fire')).toBeTruthy()
    expect(screen.getByTestId('peek-card-pasture')).toBeTruthy()
    expect(say()).toMatch(/sneak peek/)
    const deck = screen.getByTestId('peek-deck')
    await fireEvent.scroll(deck, { nativeEvent: { contentOffset: { x: CARD } } })
    expect(say()).toMatch(/Walk with friends/)
    expect(screen.getAllByTestId('dot-on')).toHaveLength(1)
    await fireEvent.scroll(deck, { nativeEvent: { contentOffset: { x: 2 * CARD } } })
    expect(say()).toMatch(/pasture grow/)
  })

  it('"Try one with me" goes to the lesson', async () => {
    await render(<SneakPeek />)
    await fireEvent.press(screen.getByText('Try one with me'))
    expect(mockPush).toHaveBeenCalledWith('/onboarding/3', undefined)
  })
})

describe('3 · Lesson: read', () => {
  it('fades John 3:16 in line by line and unlocks "I read it" after the last one', async () => {
    mockStep = 3
    await render(<LessonRead />)
    expect(mood()).toBe('sheep encouraging')
    for (const l of VERSE_LINES) expect(screen.getByText(l)).toBeTruthy()
    expect(screen.getByLabelText('John 3:16')).toBeTruthy()
    expect(screen.getByText('KING JAMES VERSION')).toBeTruthy()
    expect(screen.getByTestId('read').props.accessibilityState.disabled).toBe(true)
    await advance(900 + 4 * 1250 + 50)
    expect(screen.getByTestId('read').props.accessibilityState.disabled).toBe(false)
    expect(say()).toMatch(/Now you try a few words/)
    await fireEvent.press(screen.getByText('I read it'))
    expect(mockPush).toHaveBeenCalledWith('/onboarding/4', undefined)
  })

  it('the × leaves the lesson for the screen before it', async () => {
    mockStep = 3
    await render(<LessonRead />)
    await fireEvent.press(screen.getByTestId('close'))
    expect(mockDismissTo).toHaveBeenCalledWith('/onboarding/2')
  })
})

describe('4 · Lesson: blanks', () => {
  it('a wrong word is sad and changes nothing; the right ones celebrate and finish both blanks', async () => {
    mockStep = 4
    await render(<LessonBlanks />)
    expect(screen.getByTestId('next').props.accessibilityState.disabled).toBe(true)
    expect(screen.getByTestId('blank-now')).toBeTruthy()

    await fireEvent.press(screen.getByTestId('word-feared'))
    expect(mood()).toBe('sheep sad')
    expect(screen.getByTestId('blank-now')).toBeTruthy()
    expect(mockFeedback).toHaveBeenCalledWith('wrong')

    await fireEvent.press(screen.getByTestId('word-loved'))
    expect(mood()).toBe('sheep celebrate')
    expect(say()).toMatch(/He loved the world/)
    // The first answer is not offered for the second blank.
    expect(screen.queryByTestId('word-loved')).toBeNull()
    expect(screen.getByTestId('word-believeth')).toBeTruthy()
    expect(screen.getByTestId('next').props.accessibilityState.disabled).toBe(true)

    await fireEvent.press(screen.getByTestId('word-believeth'))
    expect(screen.getByTestId('next').props.accessibilityState.disabled).toBe(false)
    await advance(1000)
    expect(say()).toMatch(/say it back/)
    expect(mood()).toBe('sheep proud')

    await fireEvent.press(screen.getByText('Next'))
    expect(mockPush).toHaveBeenCalledWith('/onboarding/5', undefined)
  })
})

describe('5 · Lesson: say it back', () => {
  it('letting go drains the ring and the sheep says keep holding', async () => {
    mockStep = 5
    await render(<LessonSay />)
    await fireEvent(screen.getByTestId('hold'), 'pressIn')
    expect(mood()).toBe('sheep sleepy')
    await fireEvent(screen.getByTestId('hold'), 'pressOut')
    expect(say()).toMatch(/Keep holding/)
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('holding it through ends on Amen, the sheep is proud, and the lesson finishes', async () => {
    mockStep = 5
    mockHoldCompletes = true
    expect(HOLD_MS).toBe(1500)
    await render(<LessonSay />)
    await fireEvent(screen.getByTestId('hold'), 'pressIn')
    expect(screen.getByText('Amen')).toBeTruthy()
    expect(mood()).toBe('sheep proud')
    expect(mockFeedback).toHaveBeenCalledWith('hold-complete')
    await advance(1500)
    expect(mockPush).toHaveBeenCalledWith('/onboarding/6', undefined)
  })

  it('"Tap instead" says it for people who cannot hold', async () => {
    mockStep = 5
    await render(<LessonSay />)
    await fireEvent.press(screen.getByTestId('tap-instead'))
    expect(screen.getByText('Amen')).toBeTruthy()
  })
})

describe('6 · Lesson done', () => {
  it('pays +5 seeds into the draft, plants the sprout and offers the sheep maker', async () => {
    mockStep = 6
    await render(<LessonDone />)
    expect(screen.getByLabelText('Plus 5 seeds')).toBeTruthy()
    expect(screen.getByText('LESSON DONE!')).toBeTruthy()
    expect(screen.getByTestId('confetti')).toBeTruthy()
    expect(getDraft().seeds).toBe(5)
    await advance(2700)
    expect(mood()).toBe('sheep proud')
    await fireEvent.press(screen.getByText('Make my sheep'))
    expect(mockPush).toHaveBeenCalledWith('/onboarding/7', undefined)
  })

  it('does not pay twice: coming back to the screen keeps 5', async () => {
    mockStep = 6
    updateDraft({ seeds: 5 })
    await render(<LessonDone />)
    expect(getDraft().seeds).toBe(5)
  })
})

describe('the lesson runs signed out', () => {
  it('gives a mixed seed instead once rewards go to the pasture', async () => {
    setGiftsOn(true)
    await render(<LessonDone />)
    expect(screen.getByLabelText('Plus 1 mixed seed')).toBeTruthy()
    setGiftsOn(false)
  })

  it('needs no account, circle or network: it only reads and writes the in-memory draft', async () => {
    mockStep = 6
    await render(<LessonDone />)
    expect(getDraft()).toEqual({ seeds: 5 })
  })
})
