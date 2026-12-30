import type { ReactElement } from 'react'
import { beforeAll, describe, expect, it, jest } from '@jest/globals'
import { act, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { fresh, type Farm, type State } from '@biblemates/pasture'

import { loadSkia } from '../../jest.skia'
import { Pips } from '../components/session/parts'
import { Progress } from '../components/study/parts'
import { DailyBody, Harvest } from '../components/quests/DailyBody'
import { SeasonBody } from '../components/quests/SeasonBody'
import { WeeklyBody } from '../components/quests/WeeklyBody'
import { PathCard } from '../components/today/PathCard'
import { Energy } from '../components/pasture/hud/Energy'
import { ChapterBar, GuideCard } from '../components/pasture/hud/Top'
import { EatSheet } from '../components/pasture/sheets/EatSheet'
import { RebuildSheet } from '../components/pasture/sheets/RebuildSheet'
import { Story } from '../components/pasture/shops/Stalls'
import { CHAPTERS } from '../components/pasture/shops/lines'
import { openFarm } from '../components/pasture/store'
import { barFill } from '../lib/bar-fill'
import { cratesOf, SEASON, emptyState, type DailyQuestId } from '../lib/quests'
import { classicContent } from '../../jest.content'
import { setContent } from '../lib/quest-store'
import { ARC_LENGTH, PATH, arcPoint } from '../lib/today-goals'

// the stub drops animated styles: run them, and keep shared values, so a rerender draws the settled width
jest.mock('react-native-reanimated', () => {
  const { createElement, useState } = require('react') as typeof import('react')
  const { View } = require('react-native') as typeof import('react-native')
  const stub = require('../../jest.reanimated').reanimatedStub()
  // an animated SVG node becomes a View, so its animated props can be read (the SVG host drops them)
  const createAnimatedComponent = () => (props: object) => createElement(View, props)
  return {
    ...stub,
    default: { View, createAnimatedComponent },
    useSharedValue: (first: unknown) =>
      useState(() => ({
        value: first,
        get() {
          return this.value
        },
        set(v: unknown) {
          this.value = v
        },
      }))[0],
    useAnimatedStyle: (fn: () => object) => fn(),
    useAnimatedProps: (fn: () => object) => fn(),
    interpolateColor: () => '#000',
    interpolate: (v: number, from: number[], to: number[]) => {
      const i = Math.max(
        1,
        from.findIndex((x) => x >= v),
      )
      return to[i - 1]! + ((v - from[i - 1]!) / (from[i]! - from[i - 1]!)) * (to[i]! - to[i - 1]!)
    },
  }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }),
}))
jest.mock('../components/pasture/parts/ArtImage', () => ({ ArtImage: () => null }))
jest.mock('../components/ui/OutlinedTitle', () => ({ OutlinedTitle: () => null }))

beforeAll(loadSkia)

const hidden = { includeHiddenElements: true }
const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style)
const settled = async (el: () => ReactElement) => {
  const view = await render(el())
  await view.rerender(el())
}
/** The drawn width is value / total; nothing at 0, else never narrower than the bar is tall. */
const expectFill = (id: string, part: number) => {
  const s = style(id)
  expect(parseFloat(String(s.width))).toBeCloseTo(part * 100)
  expect(s.minWidth).toBe(part ? s.height : 0)
}

const openPasture = (more: Partial<State>) => {
  const now = Date.UTC(2026, 11, 23, 11)
  openFarm({
    state: { ...fresh(Math.floor(now / 86_400_000)), intro: 1, ...more },
    clock: { now, offset: 0, goals: 0, at: Date.now() },
  })
}

describe('barFill', () => {
  it.each([
    [0, '0%', 0],
    [1 / 30, `${(1 / 30) * 100}%`, 8],
    [0.5, '50%', 8],
    [1, '100%', 8],
    [1.7, '100%', 8],
    [-1, '0%', 0],
    [0 / 0, '0%', 0],
  ])('part %p', (part, width, minWidth) => {
    expect(barFill(part, 8)).toEqual({ width, minWidth, height: 8, borderRadius: 4 })
  })
})

describe('Pips', () => {
  it.each([0, 1, 2])('fills bars 1 to k completely at index %p of 3', async (i) => {
    await settled(() => <Pips i={i} total={3} color="#000" />)
    const fills = screen.getAllByTestId('pip-fill', hidden)
    expect(fills).toHaveLength(i + 1)
    for (const f of fills) expect(StyleSheet.flatten(f.props.style).width).toBe('100%')
    expect(screen.queryAllByTestId('pip-todo', hidden)).toHaveLength(2 - i)
  })
})

describe('every bar draws value / total', () => {
  it.each([0, 1 / 30, 0.5, 1])('study Progress at %p', async (part) => {
    await settled(() => <Progress testID="study" w={100} h={7} pct={part * 100} />)
    expectFill('study-fill', part)
  })

  const CIRCLE = { who: 'Rachel', whoId: 'r', line: 'Exam' }
  const IDS: DailyQuestId[] = [
    'read-luke-2',
    'answer-question',
    'memorize-verse',
    'practice-gratitude',
    'circle-prayed',
  ]
  it.each([
    [0, 5],
    [1, 5],
    [5, 5],
    [0, 4],
    [3, 4],
    [4, 4],
  ])('Harvest with %p of %p quests done', async (n, total) => {
    const circle = total === 5 ? CIRCLE : null
    const state = { ...emptyState(new Date()), circle, done: IDS.slice(0, n) }
    await settled(() => <Harvest state={state} onClaim={jest.fn()} />)
    expectFill('hero-fill', n / total)
  })

  it.each([
    [5, CIRCLE],
    [4, null],
  ])('ends the Harvest fill of %p at the center of the crate it opens', async (total, circle) => {
    const state = { ...emptyState(new Date()), circle }
    await render(<Harvest state={state} onClaim={jest.fn()} />)
    const bar = style('hero-bar')
    for (const c of cratesOf(state)) {
      const crate = style(`crate-${c.tier}`)
      expect(Number(crate.left) + Number(crate.width) / 2).toBeCloseTo(
        Number(bar.left) + Number(bar.width) * (c.need / total),
      )
    }
  })

  it.each([
    [0, undefined, false],
    [1 / 3, 1, false],
    [2 / 3, 2, false],
    [1, undefined, true],
  ] as const)('quest card pill at %p', async (part, step, done) => {
    await settled(() => (
      <DailyBody
        state={{ ...emptyState(new Date()), done: done ? ['memorize-verse'] : [] }}
        resume={step ? { q2: { step, ctx: {} } } : {}}
        onOpenQuest={jest.fn()}
        onOpenCircle={jest.fn()}
      />
    ))
    expectFill('card-memorize-verse-fill', part)
  })

  it.each([0, 1, 3, 7])('Weekly with %p read days', async (n) => {
    setContent(classicContent())
    const state = { ...emptyState(new Date()), readDays: Array.from({ length: n }, String) }
    await settled(() => <WeeklyBody now={new Date()} state={state} />)
    const { max, now } = screen.getByLabelText(/^Read.*, \d+ of \d+/, hidden).props
      .accessibilityValue
    expect(now).toBe(Math.min(n, max))
    expectFill('weekly-read-word-fill', now / max)
  })

  // the season starts on stop 1, so it has no empty state
  it.each([1, 7, SEASON.stops])('Season at stop %p', async (stop) => {
    const state = { ...emptyState(new Date()), seasonDays: Array.from({ length: stop }, String) }
    await settled(() => <SeasonBody state={state} now={new Date()} card />)
    expectFill('season-fill', stop / SEASON.stops)
  })

  it.each([0, 1, 450, 900])('pasture chapter bar at %p of 900 coins', async (earned) => {
    const farm = { goal: () => 900, st: { earned, ch: 2 } } as unknown as Farm
    await settled(() => <ChapterBar farm={farm} />)
    expectFill('chapter-fill', earned / 900)
  })

  it.each([0, 1, 25, 50])('guide card material bar at %p of 50 wood', async (wood) => {
    const farm = { st: { mat: { wood, stone: 0 } } } as unknown as Farm
    const step = { t: 'Barn', s: 'Gather', of: 1, have: 0, mat: 'barn', icon: '', tap: jest.fn() }
    await settled(() => <GuideCard farm={farm} step={step as never} />)
    const [first] = screen.getAllByTestId('mat-fill', hidden)
    const s = StyleSheet.flatten(first!.props.style)
    expect(parseFloat(String(s.width))).toBeCloseTo((wood / 50) * 100)
    expect(s.minWidth).toBe(wood ? s.height : 0)
  })

  it.each([0, 1, 25, 50])('rebuild bar at %p of 50 wood', async (wood) => {
    openPasture({ barn: 0, mat: { wood, stone: 0 } })
    await settled(() => <RebuildSheet open what="barn" />)
    const [first] = screen.getAllByTestId('rebuild-fill', hidden)
    const s = StyleSheet.flatten(first!.props.style)
    expect(parseFloat(String(s.width))).toBeCloseTo((wood / 50) * 100)
    expect(s.minWidth).toBe(wood ? s.height : 0)
  })

  it.each([0, 1, 50, 100])('Eat sheet energy at %p of 100', async (en) => {
    openPasture({ en })
    await settled(() => <EatSheet open />)
    expectFill('eat-fill', en / 100)
  })

  it.each([0, 1, 50, 100])('upright energy gauge at %p of 100', async (en) => {
    const farm = { st: { en }, maxEnergy: () => 100 } as unknown as Farm
    await settled(() => <Energy farm={farm} show />)
    const s = style('energy-level')
    expect(s.height).toBe(`${en}%`)
    expect(Number(s.minHeight) > 0).toBe(en > 0)
  })

  it.each([0, 0.001, 0.5, 1])('story chapter bar at %p of its goal', async (part) => {
    const goal = CHAPTERS[1]!.goal
    const earned = Math.ceil(goal * part)
    openPasture({ ch: 2, earned })
    await settled(() => <Story />)
    expectFill('story-fill', earned / goal)
  })
})

describe('Today’s Path line', () => {
  /** Length along the arc to parameter `t`, computed much finer than the table the card uses. */
  const lengthTo = (t: number) => {
    let len = 0
    for (let i = 1; i <= 2000; i++) {
      const a = arcPoint((t * (i - 1)) / 2000)
      const b = arcPoint((t * i) / 2000)
      len += Math.hypot(b[0] - a[0], b[1] - a[1])
    }
    return len
  }

  it.each([0, 1, 2, 3])('ends under the marker at step %p', async (step) => {
    const { t } = PATH[step]!
    await settled(() => <PathCard step={step} message="m" doneCount={step} total={3} />)
    const line = screen.getByTestId('path-progress', hidden).props.animatedProps
    expect(ARC_LENGTH - line.strokeDashoffset).toBeCloseTo(lengthTo(t), 1)
    expect(line.strokeOpacity).toBe(t ? 1 : 0)
  })
})

it('updates a late reading without moving the four visible quest cards', async () => {
  const now = new Date(2026, 11, 30, 12)
  setContent({ daily: [], weekly: [] })
  await render(
    <DailyBody state={emptyState(now)} resume={{}} onOpenQuest={() => {}} onOpenCircle={() => {}} />
  )
  const titles = () => screen.getAllByTestId(/^card-.*-title$/, hidden).map((el) => el.props.testID)
  const before = titles()
  expect(before).toHaveLength(4)
  expect(screen.getByText('Read Psalm 23', hidden)).toBeTruthy()
  await act(async () => { setContent(classicContent(now)) })
  expect(screen.getByText('Read Luke 2', hidden)).toBeTruthy()
  expect(titles()).toEqual(before)
})
