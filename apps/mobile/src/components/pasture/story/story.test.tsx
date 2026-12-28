import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh } from '@biblemates/pasture'
import { loadSkia } from '../../../../jest.skia'
import { bubblesOf } from '../hud/Bubbles'
import { openScene } from '../../../../test/pasture-scenes'
import { farm, openFarm, run, setUi, ui, useUi } from '../store'
import { Guide } from './guide'
import { StoryScene, type StoryState } from './StoryScene'
import { TalkCard } from './TalkCard'

jest.mock('react-native-reanimated', () => {
  const { reanimatedStub } = jest.requireActual<{ reanimatedStub: () => object }>(
    '../../../../jest.reanimated',
  )
  return { ...reanimatedStub(), FadeIn: { duration: () => undefined } }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }),
}))
jest.mock('../../ui/LambView', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
  return { LambView: ({ mood }: { mood: string }) => <Text>{`sheep ${mood}`}</Text> }
})

function Scene() {
  const scene = useUi((s) => s.scene)
  if (!scene) return null
  if (scene.k === 'talk') return <TalkCard talk={scene} />
  return <StoryScene scene={scene as StoryState} />
}
const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms))
const press = async (name: string) => {
  await wait(1200)
  await fireEvent.press(screen.getByRole('button', { name }))
}

beforeAll(loadSkia)
beforeEach(() => void jest.useFakeTimers())
afterEach(() => void jest.useRealTimers())

describe('the opening story', () => {
  const open = async () => {
    openScene('guide-01-story')
    await render(<Scene />)
  }

  it('ignores a stray first tap, types, and ends only on its own button', async () => {
    await open()
    await fireEvent.press(screen.getByTestId('story-tap'))
    expect(screen.getByText('GENESIS 8:22')).toBeTruthy()
    await press('Skip')
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull()
    await wait(300)
    // the first tap finishes the words, and no tap ends the story
    await fireEvent.press(screen.getByTestId('story-tap'))
    await fireEvent.press(screen.getByTestId('story-tap'))
    expect(ui().scene).toEqual({ k: 'intro' })
    await press('Let’s rebuild it')
    expect(ui().scene).toBeNull()
    expect(farm().st).toMatchObject({ intro: 1, own: { axe: 1 } })
    expect(ui().line?.text).toMatch(/^Tap Tools and take the axe/)
  })

  it('turns page by page on taps', async () => {
    await open()
    for (let page = 0; page < 3; page++) await press('Next')
    expect(screen.getByText('Barnaby')).toBeTruthy()
  })
})

describe('milestones', () => {
  it('locks on a chapter until its own buttons, then clears it', async () => {
    openScene('chapter-complete')
    farm().st.en = 10
    await render(<Scene />)
    expect(farm().st).toMatchObject({ ch: 3, pend: 3, en: 40 })
    expect(screen.getByText('CHAPTER 2 COMPLETE')).toBeTruthy()
    await wait(1200)
    await fireEvent.press(screen.getByTestId('story-tap'))
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull()
    await press('Continue')
    await press('Skip')
    await press('Let’s go!')
    expect(ui().scene).toBeNull()
    expect(farm().st.pend).toBe(0)
  })

  it('tells a new season and does not tell it twice', async () => {
    openScene('season-card')
    await render(<Scene />)
    expect(screen.getByText('Summer')).toBeTruthy()
    await press('Skip')
    await press('Let’s plant')
    expect(ui().scene).toBeNull()
    expect(farm().st.turned).toBeNull()
  })

  it('shows the new coop', async () => {
    openScene('farm-day')
    run((f) => {
      f.st.bl = [{ k: 'coop', c: 60, r: 5, d: 3, done: 1 }]
      f.st.built = 'coop'
    })
    await act(() => setUi({ scene: { k: 'built' } }))
    await render(<Scene />)
    expect(screen.getByText('The coop is done')).toBeTruthy()
    await press('Continue')
    await press('Skip')
    await press('I will!')
    expect(farm().st.built).toBeNull()
  })

  it('hands back to whoever sent the pages', async () => {
    openScene('farm-day')
    const done = jest.fn()
    await act(() => setUi({ scene: { k: 'story', beats: [{ t: 'Water.' }], done } }))
    await render(<Scene />)
    await press('Deal!')
    expect(done).toHaveBeenCalled()
  })
})

describe('a talk', () => {
  it('gives the line, then the verse, then 3 energy', async () => {
    openScene('talk-sheep')
    farm().st.en = 20
    await render(<Scene />)
    expect(screen.getByText('sheep happy')).toBeTruthy()
    await press('Go on')
    expect(screen.getByText('sheep encouraging')).toBeTruthy()
    expect(screen.getByText(/, KJV$/)).toBeTruthy()
    await press('Amen')
    await wait(300)
    expect(ui().scene).toBeNull()
    expect(farm().st.en).toBe(23)
  })

  it('closes from the x with Barnaby too', async () => {
    openScene('talk-barnaby')
    farm().st.en = 20
    await render(<Scene />)
    await press('Close')
    await wait(300)
    expect(farm().st.en).toBe(23)
  })
})

describe('on the farm', () => {
  const start = (more: object) =>
    openFarm({
      state: { ...fresh(20810), intro: 1, own: { axe: 1 }, ...more },
      clock: { now: Date.UTC(2026, 11, 23, 12), offset: 0, goals: 0, at: Date.now() },
    })

  it('moves the guide on once nothing covers the farm, and Barnaby says why', async () => {
    start({ mat: { wood: 50 } })
    await render(<Guide />)
    await wait(500)
    expect(farm().st.g).toBe(1)
    expect(ui().line?.text).toMatch(/take my pickaxe/)
    expect(screen.getByTestId('guide-arrow-tool', { includeHiddenElements: true })).toBeTruthy()
  })

  it('shares Barnaby’s bread when the guide wears the player out', async () => {
    start({ en: 0, t: { '70,5': { d: 'tree', hp: 4 } }, tool: 'axe' })
    await render(<Guide />)
    await act(() => void run((f) => f.act(70, 5)))
    await wait(10)
    expect(farm().st.en).toBe(50)
    expect(ui().line?.text).toMatch(/half my bread/)
  })

  it('keeps the bubbles off what the guide points at', () => {
    start({ g: 10, box: { wheat: 6 } })
    expect(bubblesOf(farm())).toEqual([])
    start({ g: 99, box: { wheat: 6 } })
    expect(bubblesOf(farm()).map((b) => b.id)).toEqual(['box'])
    start({ g: 6, wellok: 1, own: { water: 1 }, water: 0 })
    expect(bubblesOf(farm())).toEqual([])
  })
})
