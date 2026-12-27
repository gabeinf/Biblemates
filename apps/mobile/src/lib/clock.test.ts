// The test panel's time: quests, Today and the season follow it, and nothing that is played meanwhile is kept or sent.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockDisk: Record<string, string> = {}
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockDisk[k] ?? null,
  setItem: (k: string, v: string) => void (mockDisk[k] = v),
}))
jest.mock('@sentry/react-native', () => ({ addBreadcrumb: jest.fn() }))

const DAY = 86_400_000
/** The app as it starts. */
const boot = () => {
  jest.resetModules()
  const all = {
    clock: require('./clock') as typeof import('./clock'),
    quests: require('./quest-store') as typeof import('./quest-store'),
    today: require('./today-store') as typeof import('./today-store'),
    sessions: require('./session-store') as typeof import('./session-store'),
    events: require('./session-events') as typeof import('./session-events'),
    analytics: require('./analytics') as typeof import('./analytics'),
  }
  all.quests.bindQuestStore('u1')
  all.today.bindTodayStore('u1')
  all.sessions.bindSessionStore('u1')
  return all
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 28, 12) })
  for (const k in mockDisk) delete mockDisk[k]
})

describe('the time of the test panel', () => {
  it('is the phone’s own until it is moved', () => {
    const { clock } = boot()
    expect([clock.isPreview(), clock.now()]).toEqual([false, new Date()])
    clock.preview(DAY)
    expect([clock.isPreview(), clock.now()]).toEqual([true, new Date(Date.now() + DAY)])
  })

  it('shows another day’s quests and goals; what is done there is gone when the app loads again', () => {
    const app = boot()
    const rows = {
      daily: [
        {
          day: '2026-12-30',
          passage: 'JHN.3',
          quests: app.quests
            .getDaily()
            .quests.map((q, i) => ({
              kind: ['read', 'question', 'verse', 'gratitude'][i],
              title: `Planned ${i}`,
            })),
        },
      ],
      weekly: [],
    }
    app.quests.setContent(rows)
    app.quests.completeDaily('practice-gratitude')
    app.today.completeTodayGoal('pray')
    const disk = { ...mockDisk }

    app.clock.preview(2 * DAY)
    app.quests.refreshQuests()
    app.today.refreshToday()
    app.sessions.refreshSessions()
    expect(app.quests.getDaily().quests[0].title).toBe('Planned 0')
    expect(app.quests.getQuestState()).toMatchObject({ day: '2026-12-30', done: [] })
    expect(app.today.getTodayState()).toMatchObject({ day: '2026-12-30', done: [] })
    const sink = jest.fn()
    app.analytics.setFunnelSink(sink)
    app.events.finishGuided('q1', {}, { book: 'JHN', chapter: 3 })
    app.today.completeTodayGoal('love')
    expect(app.quests.getQuestState().done).toEqual(['answer-question']) // it can be played
    expect(mockDisk).toEqual(disk)
    expect(sink).not.toHaveBeenCalled()

    const again = boot()
    expect(again.quests.getQuestState()).toMatchObject({
      day: '2026-12-28',
      done: ['practice-gratitude'],
    })
    expect(again.today.getTodayState()).toMatchObject({ day: '2026-12-28', done: ['pray'] })
    expect(again.sessions.getSessionState().pending).toEqual([])
  })
})
