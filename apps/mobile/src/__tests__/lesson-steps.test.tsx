// The steps lessons have since 2027, each played on the Session screen from a scheduled day.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { classicContent } from '../../jest.content'
import { DailyBody } from '../components/quests/DailyBody'
import { SessionScreen } from '../components/session/SessionScreen'
import { bindJournalStore, getJournal } from '../lib/journal-store'
import { bindQuestStore, getQuestState, setContent } from '../lib/quest-store'
import { bindSessionStore, getSessionState } from '../lib/session-store'
import { mixed, quietLeft, tonight } from '../lib/session-engine'
import { remindTonight } from '../services/remind'

const mockBack = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, canGoBack: () => true, replace: jest.fn(), push: jest.fn() }),
}))
const mockDisk: Record<string, string> = {}
jest.mock('../lib/pasture-storage', () => ({
  readLocal: (k: string) => mockDisk[k] ?? null,
  writeLocal: (k: string, v: string) => ((mockDisk[k] = v), true),
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/ui/haptics', () => ({ haptic: { success: () => 0, tap: () => 0 } }))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) =>
    require('react').createElement('View', { accessibilityLabel: `sheep ${mood}` }),
}))
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'me' }) }))
jest.mock('../hooks/queries', () => ({
  useMyCircle: () => ({ data: null }),
  useCircleStudy: () => ({ data: null }),
  useMembers: () => ({ data: [] }),
  usePrayerRequests: () => ({ data: [] }),
  useStreak: () => 5,
  useSharedStreak: () => ({ data: null }),
}))
const mockPermission = { status: 'granted' }
const mockAsk = jest.fn(async () => ({ status: 'granted' }))
const mockCancel = jest.fn(async (_: string) => undefined)
const mockSchedule = jest.fn(async (_: unknown) => 'id')
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: async () => mockPermission,
  requestPermissionsAsync: () => mockAsk(),
  cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
  scheduleNotificationAsync: (n: unknown) => mockSchedule(n),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}))

const dock = () => screen.getByTestId('dock')
const ready = () => dock().props.accessibilityState.disabled === false
const say = () => screen.getByTestId('sheep-say').props.children as string
const label = () => dock().props.accessibilityLabel as string
const tap = (id: string) => fireEvent.press(screen.getByTestId(id))
const isDone = () => screen.queryByTestId('done-headline') !== null
const entries = () => Object.values(getJournal().entries).map((e) => [e.kind, e.question, e.body])

const base = { title: 'The title', say: 'The sheep says.', mood: 'curious' }
const plan = (steps: object[], kind?: string) => {
  const day = classicContent().daily[0] as object
  const session = { quest: 'question', color: '#6C7BD9', bg: '#DDE1F8', done: ['Done', 'Well.'] }
  const scripts = [{ ...session, steps: steps.map((s) => ({ ...base, ...s })) }]
  setContent({ daily: [{ ...day, kind, scripts }], weekly: [] })
}
const play = async (...steps: object[]) => {
  plan(steps)
  await render(<SessionScreen id="q1" />)
}

beforeEach(() => {
  jest.clearAllMocks()
  for (const k in mockDisk) delete mockDisk[k]
  mockPermission.status = 'granted'
  for (const bind of [bindQuestStore, bindSessionStore, bindJournalStore]) {
    bind(null)
    bind('u1')
  }
})
afterEach(() => {
  jest.useRealTimers()
})

describe('story', () => {
  it('goes on by a tap on the page or the button, and the last page ends it', async () => {
    await play({ type: 'story', pages: ['One.', 'Two.', 'Three.'] })
    expect(screen.getByText('One.')).toBeTruthy()
    await tap('reading-card')
    expect(screen.getByText('Two.')).toBeTruthy()
    expect(screen.getByLabelText('Card 2 of 3')).toBeTruthy()
    expect(label()).toBe('Next')
    await fireEvent.press(dock())
    expect(label()).toBe('Continue')
    await tap('reading-card') // a tap too many does not skip the end
    expect(screen.getByText('Three.')).toBeTruthy()
    await fireEvent.press(dock())
    expect(isDone()).toBe(true)
    expect(getQuestState().done).toEqual(['answer-question'])
  })
})

describe('letter', () => {
  const letter = { type: 'letter', lines: ['Dear God,', 'Thank You for waiting.'] }

  it('Amen goes on, and nothing is kept', async () => {
    await play(letter)
    expect(screen.getByText('Thank You for waiting.')).toBeTruthy()
    await tap('later')
    expect(isDone()).toBe(true)
    expect(entries()).toEqual([])
  })

  it('Make it mine begins with its first line, and is kept as a prayer', async () => {
    await play(letter)
    expect(label()).toBe('Make it mine')
    await fireEvent.press(dock())
    expect(screen.getByTestId('write-0').props.value).toBe('Dear God,\n')
    expect(ready()).toBe(false) // the first line alone is no answer
    await fireEvent.changeText(screen.getByTestId('write-0'), 'Dear God,\nit is me.')
    await fireEvent.press(dock())
    expect(isDone()).toBe(true)
    expect(entries()).toEqual([['prayer', 'The title', 'Dear God,\nit is me.']])
    expect(JSON.stringify(getSessionState())).not.toContain('it is me') // that goes to the server
  })
})

describe('still', () => {
  it('counts down by the clock, can end early, and says when it is over', async () => {
    jest.useFakeTimers({ now: new Date(2027, 1, 1, 9) })
    await play({ type: 'still', ref: 'PSA.46.10', seconds: 60 }, { type: 'scale' })
    expect(screen.getByText(/Be still, and know that I am God/)).toBeTruthy()
    expect(screen.getByTestId('still-left').props.children).toBe('1:00')
    expect(ready()).toBe(true)
    await act(async () => jest.advanceTimersByTime(20_000))
    expect(screen.getByTestId('still-left').props.children).toBe('0:40')
    // the phone slept: no timer ran, but the minute is over
    jest.setSystemTime(new Date(2027, 1, 1, 9, 5))
    await act(async () => jest.advanceTimersByTime(1000))
    expect(label()).toBe('Amen')
    expect(say()).toBe('That was good. Thank you for staying.')
    await fireEvent.press(dock())
    expect(screen.getByTestId('step-count').props.children).toBe('2 / 2')
    expect(quietLeft(0, 200_000, 120)).toBe(0)
  })
})

describe('order and match', () => {
  it('order: the next one is right, any other is a try, and nothing blocks', async () => {
    await play({ type: 'order', items: ['First', 'Then', 'Last'], yes: 'That is it!' })
    expect(ready()).toBe(false)
    expect(screen.getByTestId('find').props.children).toBe('Tap the first one.')
    await tap('order-2')
    expect(say()).toBe('Almost. Something else came before that.')
    expect(screen.getByLabelText('Last, not the right answer')).toBeTruthy()
    await tap('order-0')
    expect(screen.getByLabelText('First, first')).toBeTruthy()
    await tap('order-1')
    await tap('order-2')
    expect(say()).toBe('That is it!')
    await fireEvent.press(dock())
    expect(isDone()).toBe(true)
  })

  it('match: one left side at a time', async () => {
    const pairs = [
      ['Noah', 'built an ark'],
      ['David', 'kept sheep'],
      ['Ruth', 'stayed'],
    ]
    await play({ type: 'match', pairs, yes: 'All of them!' })
    expect(screen.getByLabelText('Find the pair of: Noah')).toBeTruthy()
    await tap('match-1')
    expect(say()).toBe('Almost. Try another one.')
    for (const k of [0, 1, 2]) await tap(`match-${k}`)
    expect(screen.getByLabelText('Ruth: stayed, a pair')).toBeTruthy()
    expect(say()).toBe('All of them!')
    expect(ready()).toBe(true)
  })

  it('are mixed the same way each time, and never in their right order', () => {
    for (let n = 3; n <= 5; n++)
      for (let i = 0; i < 60; i++) {
        const words = Array.from({ length: n }, (_, k) => `${i} ${k}`)
        const m = mixed(words)
        expect(m).toEqual(mixed(words))
        expect([...m].sort()).toEqual(words.map((_, k) => k))
        expect(m).not.toEqual(words.map((_, k) => k))
      }
  })
})

describe('truth', () => {
  const truth = {
    text: 'God was in the earthquake.',
    yes: 'Yes.',
    no: 'Almost.',
    why: 'It was small.',
  }

  it('says why with the verse, for a right and a wrong answer', async () => {
    await play({ type: 'truth', ...truth, ok: false, ref: '1KI.19.12' })
    expect(screen.getByText('God was in the earthquake.')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('True'))
    await fireEvent.press(dock())
    expect(say()).toBe('Almost.')
    const right = screen.getByLabelText('Not quite, correct answer')
    expect(right.props.accessibilityState).toMatchObject({ disabled: true })
    expect(screen.getByText(/It was small\. 1 Kings 19:12: “.*a still small voice\.”/)).toBeTruthy()
    await fireEvent.press(dock())
    expect(isDone()).toBe(true)
  })
})

describe('scale', () => {
  it('keeps the face in the journal; Skip keeps nothing', async () => {
    await play({ type: 'scale' }, { type: 'scale', title: 'And now?' })
    expect(ready()).toBe(false)
    await fireEvent.press(screen.getByRole('radio', { name: 'Low' }))
    expect(say()).toBe('That is all right. We go slowly today.')
    await fireEvent.press(dock())
    expect(ready()).toBe(false) // the second one begins without a face
    await tap('later')
    expect(isDone()).toBe(true)
    expect(entries()).toEqual([['journal', 'The title', 'Low']])
    expect(JSON.stringify(getSessionState())).not.toContain('Low')
  })
})

describe('do', () => {
  const step = { type: 'do', body: 'Call somebody.' }

  it('I did it finishes the quest', async () => {
    await play(step)
    await fireEvent.press(dock())
    expect(mockCancel).toHaveBeenCalledWith('do-tonight') // nothing to be reminded of
    expect(getQuestState().done).toEqual(['answer-question'])
  })

  it('Remind me tonight says when, and the step waits', async () => {
    jest.useFakeTimers({ now: new Date(2027, 1, 1, 9) })
    await play(step)
    await tap('later')
    await act(async () => undefined)
    expect(say()).toMatch(/^I will remind you at 8:00/)
    expect(mockSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ trigger: { type: 'date', date: new Date(2027, 1, 1, 20) } }),
    )
    await tap('later') // See you later
    expect(mockBack).toHaveBeenCalled()
    expect(getSessionState().progress.q1).toMatchObject({ step: 0 })
    expect(getQuestState().done).toEqual([])
  })

  it('asks once for permission, and promises nothing it cannot keep', async () => {
    const noon = new Date(2027, 1, 1, 12)
    mockPermission.status = 'undetermined'
    await expect(remindTonight('x', noon)).resolves.toEqual(new Date(2027, 1, 1, 20))
    expect(mockAsk).toHaveBeenCalledTimes(1)
    mockPermission.status = 'denied'
    await expect(remindTonight('x', noon)).resolves.toBeNull()
    expect(mockSchedule).toHaveBeenCalledTimes(1)
    await play(step)
    await tap('later')
    await act(async () => undefined)
    expect(say()).toBe('I cannot remind you tonight, but it waits for you here.')
  })

  it('tonight is 20:00, later an hour from now, and never after 22:00', () => {
    const at = (h: number, m = 0) => new Date(2027, 1, 1, h, m)
    expect(tonight(at(8))).toEqual(at(20))
    expect(tonight(at(19, 30))).toEqual(at(20, 30))
    expect(tonight(at(21))).toEqual(at(22))
    expect(tonight(at(21, 1))).toBeNull()
  })
})

describe('the card of the day', () => {
  const card = () =>
    render(
      <DailyBody
        state={getQuestState()}
        resume={{}}
        onOpenQuest={() => 0}
        onOpenCircle={() => 0}
      />,
    )

  it('names the kind of the lesson, on the question and in words for a screen reader', async () => {
    plan([{ type: 'scale' }], 'Meet God')
    await card()
    expect(screen.getByTestId('card-answer-question-kind').props.children).toBe('Meet God')
    expect(screen.getByLabelText(/^Meet God: Answer one question/)).toBeTruthy()
    expect(screen.queryByTestId('card-memorize-verse-kind')).toBeNull()
  })

  it('has none on a day without a kind', async () => {
    plan([{ type: 'scale' }])
    await card()
    expect(screen.queryByTestId('card-answer-question-kind')).toBeNull()
  })
})
