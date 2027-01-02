import { dayKey } from '../lib/quests'
// Screen test for the guided Session. Lives outside app/ so expo-router doesn't treat it as a route.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { classicContent } from '../../jest.content'
import { SessionScreen } from '../components/session/SessionScreen'
import { bindQuestStore, getQuestState, setCircleNow, setContent } from '../lib/quest-store'
import { bindReadingStore } from '../lib/reading-store'
import { bindSessionStore, getSessionState, leaveSession } from '../lib/session-store'
import { bundledSource } from '../lib/session-scripts'
import { liveEntries } from '../lib/journal'
import { bindJournalStore, forgetJournal, getJournal } from '../lib/journal-store'
import { bindTodayStore, completeTodayGoal, getTodayState, setReadTarget } from '../lib/today-store'

const mockBack = jest.fn()
const mockReplace = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    canGoBack: () => true,
    replace: mockReplace,
    push: jest.fn(),
  }),
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
const mockHaptic = jest.fn()
jest.mock('../components/ui/haptics', () => ({
  haptic: { success: () => mockHaptic(), tap: () => undefined },
}))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) =>
    require('react').createElement('View', {
      testID: 'sheep',
      accessibilityLabel: `sheep ${mood}`,
    }),
}))
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'me' }) }))
const mockMembers = {
  data: [
    { user_id: 'me', profile: { display_name: 'Ruth Miller' } },
    { user_id: 'r', profile: { display_name: 'Rachel Stone' } },
    { user_id: 'g', profile: { display_name: 'Gideon Park' } },
  ] as unknown[],
}
/** Null: a server without the shared streak. */
let mockShared: unknown = null
jest.mock('../hooks/queries', () => ({
  useMyCircle: () => ({ data: { id: 'c1' } }),
  useCircleStudy: (id?: string) => ({
    data: id && {
      started_on: '2026-01-01',
      study: { total_days: 1, days: [{ day_number: 1, book_id: 'JHN', chapter: 3 }] },
    },
  }),
  useMembers: () => mockMembers,
  usePrayerRequests: () => ({
    data: [{ user_id: 'r', body: 'Exam this week', answered_at: null, created_at: '2026-12-18' }],
  }),
  useStreak: () => 5,
  useSharedStreak: () => ({ data: mockShared }),
}))
const mockFeedback = jest.fn()
jest.mock('../lib/session-feedback', () => ({ feedback: (e: string) => mockFeedback(e) }))

let mockReduce = false
let mockHoldCompletes = false
jest.mock('react-native-reanimated', () => {
  const stub = require('../../jest.reanimated').reanimatedStub()
  return {
    ...stub,
    // A hold that runs its full 2.4 s: the completion callback fires at once.
    withTiming: (v: number, _o: unknown, cb?: (fin: boolean) => void) => {
      if (mockHoldCompletes && cb) cb(true)
      return v
    },
    useReducedMotion: () => mockReduce,
  }
})

/** Today's `love` session, with other steps. */
function scheduleLove(steps: unknown[]) {
  const [day] = classicContent().daily as Record<string, unknown>[]
  const session = { ...bundledSource.get('love')!, steps }
  const goals = { love: { title: 'Be kind', tag: 'Later', session } }
  setContent({ daily: [{ ...day, goals }], weekly: [] })
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const dock = () => screen.getByTestId('dock')
const dockReady = () => dock().props.accessibilityState.disabled === false
const say = () => screen.getByTestId('sheep-say').props.children as string

beforeEach(() => {
  jest.clearAllMocks()
  setContent(classicContent())
  mockReduce = false
  mockHoldCompletes = false
  for (const bind of [
    bindQuestStore,
    bindTodayStore,
    bindReadingStore,
    bindSessionStore,
    bindJournalStore,
  ])
    bind(null)
  for (const bind of [
    bindQuestStore,
    bindTodayStore,
    bindReadingStore,
    bindSessionStore,
    bindJournalStore,
  ])
    (bind as (u: string) => void)('u1')
})
afterEach(() => {
  jest.useRealTimers()
})

const open = (id: Parameters<typeof SessionScreen>[0]['id']): ReactElement => (
  <SessionScreen id={id} />
)

describe('step screen', () => {
  it('shows the pips, "n / N", the sheep line, one card and a gray button until the step is done', async () => {
    await render(open('pray'))
    expect(screen.getByTestId('step-count').props.children).toBe('1 / 3')
    expect(screen.getByRole('progressbar', { name: 'Step 1 of 3' })).toBeTruthy()
    expect(screen.getByTestId('step-title').props.children).toBe('Who are you praying for?')
    expect(say()).toBe('Who is on your heart today?')
    expect(screen.getByLabelText('sheep curious')).toBeTruthy()
    expect(dockReady()).toBe(false)
    expect(screen.getByLabelText(/Rachel, Exam this week/)).toBeTruthy() // the friend's open request is the hint
    expect(screen.queryByLabelText(/Ruth/)).toBeNull() // not yourself
  })

  it('says a new line each step and exposes the sheep speech as text', async () => {
    await render(open('love'))
    expect(screen.getByTestId('sheep-say').props.accessibilityLabel).toBe(
      'Sheep says: Love is small and doable, baa.',
    )
    await fireEvent.press(screen.getByTestId('opt-0'))
    expect(dockReady()).toBe(true)
    await fireEvent.press(dock())
    expect(say()).toBe('Off you go! Come back when you are done.')
    expect(screen.getByLabelText('sheep determined')).toBeTruthy()
    expect(screen.getByTestId('step-count').props.children).toBe('2 / 3')
  })
})

describe('cards', () => {
  it('reads the circle’s study when the reminder about it was tapped', async () => {
    await render(<SessionScreen id="read" ofStudy />)
    expect(screen.getByText(/^JOHN 3:/)).toBeTruthy()
  })

  it('reads Psalm 23 one card at a time (Next, Next, Continue) from the bundled KJV', async () => {
    await render(open('read'))
    expect(screen.getByText('PSALM 23:1-2')).toBeTruthy()
    expect(screen.getByText(/He maketh me to lie down in green pastures/)).toBeTruthy()
    expect(dockReady()).toBe(true)
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy()
    await fireEvent.press(dock())
    expect(screen.getByText('PSALM 23:3-4')).toBeTruthy()
    await fireEvent.press(dock())
    expect(screen.getByText('PSALM 23:5-6')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy()
    expect(screen.getByTestId('step-count').props.children).toBe('1 / 3') // still on the cards step
    await fireEvent.press(dock())
    expect(screen.getByTestId('step-count').props.children).toBe('2 / 3')
  })

  it('reads today’s chapter when the goal is not Psalm 23', async () => {
    setReadTarget({ book_id: 'JHN', chapter: 3 })
    await render(open('read'))
    expect(screen.getByText('JOHN 3:1-4')).toBeTruthy()
  })
})

describe('pick, quiz and multi', () => {
  it('a quiz: Check shows right and wrong with a mark, the why box and the sheep, and never blocks', async () => {
    await render(open('q0'))
    await press('Next')
    await press('Next')
    await press('Continue')
    expect(screen.getByTestId('step-title').props.children).toBe('What did the angel say first?')
    await fireEvent.press(screen.getByTestId('opt-1')) // Go home
    expect(screen.getByRole('button', { name: 'Check' })).toBeTruthy()
    await fireEvent.press(dock())
    expect(say()).toBe('Close! It was “Fear not”.')
    expect(screen.getByLabelText('sheep thinking')).toBeTruthy()
    expect(screen.getByText('✓ Right')).toBeTruthy() // not by color alone
    expect(screen.getByText('✕ Not this')).toBeTruthy()
    expect(screen.getByText(/Fear not: for, behold/)).toBeTruthy()
    expect(screen.getByLabelText('Fear not, correct answer')).toBeTruthy()
    expect(mockFeedback).toHaveBeenCalledWith('wrong')
    await fireEvent.press(screen.getByTestId('opt-2')) // the answers are locked once checked
    expect(screen.queryByLabelText('Follow the star, not the right answer')).toBeNull()
    await press('Continue') // a wrong answer still finishes the quest
    expect(screen.getByTestId('done-headline')).toBeTruthy()
    expect(getQuestState().done).toEqual(['read-luke-2'])
  })

  it('a right answer cheers', async () => {
    await render(open('q1'))
    await fireEvent.press(screen.getByTestId('opt-1'))
    await fireEvent.press(dock())
    expect(say()).toBe('Yes! He goes after the one.')
    expect(screen.getByLabelText('sheep excited')).toBeTruthy()
    expect(mockFeedback).toHaveBeenCalledWith('correct')
  })

  it('multi: exactly three, a fourth is refused with a toast, and a chip can be swapped', async () => {
    const love = bundledSource.get('love')!
    const multi = {
      type: 'multi',
      key: 'things',
      n: 3,
      title: 'Pick',
      say: 'Pick three.',
      mood: 'curious',
      opts: ['Family', 'Friends', 'Food', 'Sunshine', 'Home', 'Music'],
    }
    scheduleLove([multi, { ...love.steps[1], body: '{things}' }])
    await render(open('love'))
    for (const k of [0, 1, 2]) await fireEvent.press(screen.getByTestId(`chip-${k}`))
    expect(screen.getByTestId('count').props.children).toBe('3 of 3 picked')
    expect(dockReady()).toBe(true)
    await fireEvent.press(screen.getByTestId('chip-5'))
    expect(screen.getByText('Just 3 for now')).toBeTruthy()
    expect(screen.getByTestId('count').props.children).toBe('3 of 3 picked')
    await fireEvent.press(screen.getByTestId('chip-1')) // unpick
    expect(dockReady()).toBe(false)
    await fireEvent.press(screen.getByTestId('chip-5'))
    await fireEvent.press(dock())
    expect(screen.getByText('Family, Food, Music')).toBeTruthy() // the hold step names what they picked
  })
})

describe('hold to pray', () => {
  const toHold = async () => {
    await render(open('q3'))
    await fireEvent.changeText(screen.getByTestId('write-0'), 'Rain on the roof')
    await fireEvent.press(dock())
  }

  it('has a tap alternative that completes it: "Heard", the sheep says amen, the button turns on', async () => {
    await toHold()
    expect(dockReady()).toBe(false)
    expect(screen.getByRole('button', { name: 'Hold to thank' })).toBeTruthy()
    await fireEvent.press(screen.getByTestId('tap-instead'))
    expect(say()).toBe('Amen. He heard you.')
    expect(screen.getByText('Heard')).toBeTruthy()
    expect(screen.queryByTestId('tap-instead')).toBeNull()
    expect(dockReady()).toBe(true)
    expect(screen.getByRole('button', { name: 'Amen' })).toBeTruthy()
    expect(mockFeedback).toHaveBeenCalledWith('hold-complete')
  })

  it('sleepy sheep while holding; releasing early resets and says keep holding', async () => {
    jest.useFakeTimers()
    await toHold()
    await fireEvent(screen.getByTestId('hold'), 'pressIn')
    expect(screen.getByLabelText('sheep sleepy')).toBeTruthy()
    jest.advanceTimersByTime(900) // held for a bit, not the full 2.4 s
    await fireEvent(screen.getByTestId('hold'), 'pressOut')
    expect(say()).toBe('Keep holding. I am right here.')
    expect(screen.getByLabelText('sheep curious')).toBeTruthy()
    expect(dockReady()).toBe(false)
    await fireEvent(screen.getByTestId('hold'), 'pressIn') // and it can be tried again
    expect(screen.getByLabelText('sheep sleepy')).toBeTruthy()
  })

  it('completes when the ring fills', async () => {
    mockHoldCompletes = true
    await toHold()
    await fireEvent(screen.getByTestId('hold'), 'pressIn')
    expect(screen.getByText('Heard')).toBeTruthy()
    expect(dockReady()).toBe(true)
  })

  it('with reduce-motion there is no ring to hold: one tap prays, and "Tap instead" is gone', async () => {
    mockReduce = true
    await toHold()
    expect(screen.queryByTestId('tap-instead')).toBeNull()
    expect(screen.getByRole('button', { name: 'Tap to thank' })).toBeTruthy()
    await fireEvent.press(screen.getByTestId('hold'))
    expect(screen.getByText('Heard')).toBeTruthy()
  })
})

describe('fill', () => {
  it('a wrong word leaves the blank empty and the sheep encourages; the right words fill in order', async () => {
    await render(open('q2'))
    await press('Continue') // read it twice
    expect(screen.getByTestId('step-title').props.children).toBe('Fill in the missing words')
    await fireEvent.press(screen.getByTestId('word-king'))
    expect(say()).toBe('Almost. Try another word.')
    expect(screen.getByLabelText('Blank 1, empty')).toBeTruthy()
    expect(dockReady()).toBe(false)
    await fireEvent.press(screen.getByTestId('word-shepherd'))
    await fireEvent.press(screen.getByTestId('word-shall'))
    expect(screen.getByLabelText('Blank 2: shall')).toBeTruthy()
    expect(dockReady()).toBe(false)
    await fireEvent.press(screen.getByTestId('word-want'))
    expect(say()).toBe('You know it!')
    expect(dockReady()).toBe(true)
    await press('Continue')
    expect(screen.getByText(/The LORD is my shepherd; I shall not want\./)).toBeTruthy() // confirm: say it from memory
    expect(screen.getByRole('button', { name: 'I said it' })).toBeTruthy()
  })
})

describe('leave and Resume', () => {
  it('leaving step 1 untouched just closes, with nothing saved', async () => {
    await render(open('pray'))
    await fireEvent.press(screen.getByTestId('close'))
    expect(mockBack).toHaveBeenCalledTimes(1)
    expect(getSessionState().progress).toEqual({})
  })

  it('asks first once the user has chosen something; "Keep going" stays', async () => {
    await render(open('pray'))
    await fireEvent.press(screen.getByLabelText(/Rachel/))
    await fireEvent.press(screen.getByTestId('close'))
    expect(screen.getByText('Leave for now?')).toBeTruthy()
    expect(
      screen.getByText('Your progress is saved. You can pick it up from the same step.'),
    ).toBeTruthy()
    await fireEvent.press(screen.getByTestId('keep-going'))
    expect(mockBack).not.toHaveBeenCalled()
    expect(getSessionState().progress).toEqual({})
  })

  it('"Save and leave" saves the step and choices, and reopening resumes there with the choices kept', async () => {
    const first = await render(open('pray'))
    await fireEvent.press(screen.getByLabelText(/Rachel/))
    await press('Continue')
    await fireEvent.press(screen.getByTestId('opt-2')) // Wisdom
    await fireEvent.press(screen.getByTestId('close'))
    await fireEvent.press(screen.getByTestId('save-leave'))
    expect(mockBack).toHaveBeenCalledTimes(1)
    expect(getSessionState().progress.pray).toEqual({
      step: 1,
      ctx: { who: 'Rachel', whoId: 'r', ask: 'Wisdom', askId: 'wisdom' },
    })
    expect(getSessionState().saves).toHaveLength(1) // queued for the server too
    await first.unmount()

    await render(open('pray'))
    expect(screen.getByTestId('step-count').props.children).toBe('2 / 3')
    expect(say()).toBe('Welcome back! Step 2 of 3.')
    expect(screen.getByTestId('step-sub').props.children).toBe('For Rachel.')
    await fireEvent.press(screen.getByTestId('opt-4')) // picking something ends the welcome
    expect(dockReady()).toBe(true)
    await press('Continue')
    expect(screen.getByTestId('step-title').props.children).toBe('Hold and pray for Rachel')
    expect(screen.getByTestId('step-sub').props.children).toBe(
      'Ask for peace. One minute is plenty.',
    )
  })

  it('a session that got other steps while it was open is not picked up in the middle', async () => {
    await render(open('love'))
    await fireEvent.press(screen.getByTestId('opt-1'))
    const [day] = classicContent().daily as Record<string, unknown>[]
    const session = {
      ...bundledSource.get('love')!,
      steps: bundledSource.get('love')!.steps.slice(1),
    }
    const goals = { love: { title: 'Be kind', tag: 'Later', session } }
    setContent({ daily: [{ ...day, goals }], weekly: [] })
    await fireEvent.press(screen.getByTestId('close'))
    await fireEvent.press(screen.getByTestId('save-leave'))
    expect(mockBack).toHaveBeenCalledTimes(1)
    expect(getSessionState().progress).toEqual({})
  })

  it('"Remind me later" on the love step saves and leaves', async () => {
    await render(open('love'))
    await fireEvent.press(screen.getByTestId('opt-1'))
    await fireEvent.press(dock())
    expect(screen.getByText('Help with something.')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('later'))
    expect(mockBack).toHaveBeenCalledTimes(1)
    expect(getSessionState().progress.love).toEqual({
      step: 1,
      ctx: { act: 'Help with something' },
    })
  })
})

describe('Done', () => {
  const finishLove = async () => {
    await fireEvent.press(screen.getByTestId('opt-0'))
    await fireEvent.press(dock())
    await fireEvent.press(dock()) // I did it
    await fireEvent.press(screen.getByTestId('opt-0'))
    await fireEvent.press(dock())
  }

  it('celebrates: headline, line, streak +1 on the first session, what is left, and one sprout', async () => {
    setReadTarget({ book_id: 'PSA', chapter: 23 })
    await render(open('love'))
    await finishLove()
    expect(screen.getByLabelText('sheep celebrate')).toBeTruthy()
    expect(screen.getByTestId('done-headline')).toBeTruthy()
    expect(screen.getByLabelText('LOVE SHOWN')).toBeTruthy()
    expect(screen.getByTestId('done-line').props.children).toBe(
      'Small love counts. Thank you for showing it.',
    )
    expect(screen.getByLabelText('Your pasture grew, 1 sprout today')).toBeTruthy()
    expect(screen.getByTestId('sprout-count').props.children).toBe('1 sprout today')
    expect(screen.getAllByTestId('sprout-new')).toHaveLength(1)
    expect(screen.queryByTestId('tile-seeds')).toBeNull() // the server has not said that it gives any
    expect(screen.getByTestId('streak-title').props.children).toBe('Streak +1')
    expect(screen.getByLabelText('Streak +1, 6 days')).toBeTruthy()
    expect(screen.getByTestId('done-left').props.children).toBe('2 goals left on today’s path.')
    expect(screen.getByRole('button', { name: 'Back to Today' })).toBeTruthy()
    expect(mockFeedback).toHaveBeenCalledWith('done')
    expect(mockHaptic).toHaveBeenCalled()
    expect(getTodayState().done).toEqual(['love'])
    expect(getSessionState().done).toEqual(['love'])
    expect(screen.queryByTestId('close')).toBeNull()
  })

  it('the third goal is "Day complete" and the evening star is waiting', async () => {
    setReadTarget({ book_id: 'PSA', chapter: 23 })
    completeTodayGoal('read')
    completeTodayGoal('pray')
    await render(open('love'))
    await finishLove()
    expect(screen.getByLabelText('DAY COMPLETE')).toBeTruthy()
    expect(screen.getByTestId('done-line').props.children).toBe(
      'All three goals walked. Your streak is safe.',
    )
    expect(screen.getByTestId('done-left').props.children).toBe(
      'The evening star is waiting on your path.',
    )
  })

  it('with friends who all rest, the third goal speaks to one person: the streak is safe', async () => {
    const me = { id: 'u1', name: 'Ruth', in: false, counts: true, rest: false }
    const ben = { id: 'u2', name: 'Ben', in: false, counts: false, rest: true }
    const day = dayKey(new Date())
    mockShared = {
      circle: true,
      day,
      n: 4,
      best: 4,
      in: 0,
      of: 1,
      people: [me, ben],
      full: false,
      days: {},
      last: null,
      repair: null,
      fixed: null,
      lost: null,
      repairs: 0,
      coins: 0,
      seen: {},
    }
    setReadTarget({ book_id: 'PSA', chapter: 23 })
    completeTodayGoal('read')
    completeTodayGoal('pray')
    await render(open('love'))
    await finishLove()
    expect(screen.getByTestId('done-line').props.children).toBe(
      'All three goals walked. Your streak is safe.',
    )
    expect(screen.queryByText(/everyone|together|your circle|\d of \d/i)).toBeNull()
  })

  it('a later session of the day says "Streak safe" and grows a second sprout; Back returns, the pasture link routes', async () => {
    setReadTarget({ book_id: 'PSA', chapter: 23 })
    const first = await render(open('love'))
    await finishLove()
    await first.unmount()
    await render(open('q3'))
    await fireEvent.changeText(screen.getByTestId('write-0'), 'Rain on the roof')
    await fireEvent.press(dock())
    await fireEvent.press(screen.getByTestId('tap-instead'))
    await fireEvent.press(dock())
    expect(screen.getByTestId('streak-title').props.children).toBe('Streak safe')
    expect(screen.getByTestId('sprout-count').props.children).toBe('2 sprouts today')
    expect(screen.getByTestId('done-left').props.children).toBe('1 more quest to open a crate.') // only q3 done of the quests
    expect(screen.getByRole('button', { name: 'Back to Quests' })).toBeTruthy()
    await press('Back to Quests')
    expect(mockBack).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByTestId('pasture'))
    expect(mockReplace).toHaveBeenCalledWith('/pasture')
  })

  it('finishing twice (a double tap on the last button) is one completion', async () => {
    await render(open('love'))
    await fireEvent.press(screen.getByTestId('opt-0'))
    await fireEvent.press(dock())
    await fireEvent.press(dock())
    await fireEvent.press(screen.getByTestId('opt-0'))
    const d = dock()
    await fireEvent.press(d)
    await fireEvent.press(d)
    expect(getSessionState().pending).toHaveLength(1)
    expect(getTodayState().pending).toHaveLength(1)
  })

  it('the pray session’s Done names the friend and carries their id to the server', async () => {
    await render(open('pray'))
    await fireEvent.press(screen.getByLabelText(/Rachel/))
    await press('Continue')
    await fireEvent.press(screen.getByTestId('opt-0'))
    await press('Continue')
    await fireEvent.press(screen.getByTestId('tap-instead'))
    await press('Amen')
    expect(screen.getByLabelText('PRAYER SENT')).toBeTruthy()
    expect(screen.getByTestId('done-line').props.children).toBe(
      'Rachel will know you prayed.',
    )
    expect(getSessionState().pending[0].ctx).toMatchObject({
      who: 'Rachel',
      whoId: 'r',
      ask: 'Healing',
      askId: 'healing',
    })
  })

  it('promises nothing when nobody will be told: a friend who has left, or a second prayer today', async () => {
    const pray = async () => {
      await fireEvent.press(screen.getByTestId('opt-0'))
      await press('Continue')
      await fireEvent.press(screen.getByTestId('tap-instead'))
      await press('Amen')
      return screen.getByTestId('done-line').props.children
    }
    setCircleNow({ team: true, circle: { who: 'Dinah', whoId: 'gone', line: 'Exam' } })
    const first = await render(open('qc'))
    expect(await pray()).toBe('He heard you.')
    await first.unmount()
    setCircleNow({ team: true, circle: { who: 'Rachel', whoId: 'r', line: 'Exam' } })
    await render(open('qc'))
    expect(await pray()).toBe('He heard you.') // the quest was done today: the server hears of no second one
  })

  it('a Circle prayer picked up again is for whoever the card names now', async () => {
    leaveSession('qc', 1, { who: 'Gideon', whoId: 'g', ask: 'Joy' })
    setCircleNow({ team: true, circle: { who: 'Rachel', whoId: 'r', line: 'Exam this week' } })
    await render(open('qc'))
    expect(screen.getByTestId('step-title').props.children).toBe('Hold and pray for Rachel')
  })

  it('the Circle quest prays for the friend with an open request without asking who', async () => {
    setCircleNow({ team: true, circle: { who: 'Rachel', whoId: 'r', line: 'Exam this week' } })
    await render(open('qc'))
    expect(screen.getByTestId('step-title').props.children).toBe('What will you ask for?')
    expect(screen.getByTestId('step-sub').props.children).toBe('For Rachel.')
    await fireEvent.press(screen.getByTestId('opt-5'))
    await press('Continue')
    await fireEvent.press(screen.getByTestId('tap-instead'))
    await press('Amen')
    expect(getSessionState().pending[0]).toMatchObject({
      id: 'qc',
      ctx: { who: 'Rachel', whoId: 'r', ask: 'Joy', askId: 'joy' },
    })
    expect(getQuestState().done).toEqual(['circle-prayed'])
  })
})

describe('in your own words', () => {
  beforeEach(() => {
    bindJournalStore('me')
    forgetJournal()
  })
  const entries = () => liveEntries(getJournal())
  const field = (f: number) => screen.getByTestId(`write-${f}`)

  it('one of three is enough; it goes to the journal, never into what the server gets', async () => {
    await render(open('q3'))
    expect(dockReady()).toBe(false)
    await fireEvent.press(screen.getByTestId('starter-1'))
    expect(field(0).props.value).toBe('Today I noticed ')
    expect(dockReady()).toBe(false) // a chip alone is not an answer
    await fireEvent.press(screen.getByTestId('starter-0'))
    expect(field(0).props.value).toBe('I am thankful for ')
    await fireEvent.changeText(field(0), 'I am thankful for rain')
    await fireEvent.press(dock())
    expect(entries()).toEqual([
      expect.objectContaining({
        kind: 'gratitude',
        question: 'What are you thankful for?',
        body: 'I am thankful for rain',
      }),
    ])
    expect(JSON.stringify(getSessionState())).not.toContain('thankful for rain')
    expect(screen.getByTestId('step-title').props.children).toBe('Thank Him')
  })

  it('Skip always works and keeps nothing', async () => {
    await render(open('q3'))
    await fireEvent.press(screen.getByTestId('later'))
    expect(entries()).toEqual([])
    expect(screen.getByTestId('step-title').props.children).toBe('Thank Him')
  })

  it('what was typed is still there after the app closes', async () => {
    const first = await render(open('q3'))
    await fireEvent.changeText(field(1), 'A friend')
    await first.unmount() // no "Save and leave"
    bindJournalStore(null)
    bindJournalStore('me')
    await render(open('q3'))
    expect(field(1).props.value).toBe('A friend')
  })

  it('"Say why" is optional, and kept with the answer it is about', async () => {
    scheduleLove(bundledSource.get('love')!.steps.slice(2))
    await render(open('love'))
    await fireEvent.press(screen.getByTestId('opt-0'))
    await fireEvent.press(screen.getByTestId('say-why-open'))
    await fireEvent.changeText(screen.getByTestId('say-why'), 'She smiled.')
    await fireEvent.press(dock())
    expect(entries()).toEqual([
      expect.objectContaining({
        kind: 'reflection',
        question: 'How did it feel? Warm',
        body: 'She smiled.',
      }),
    ])
  })
})
