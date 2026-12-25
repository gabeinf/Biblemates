import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { Pips } from '../components/session/parts'
import { Progress } from '../components/study/parts'
import { ProgressBar } from '../components/ui/ProgressBar'
import { Harvest } from '../components/quests/DailyBody'
import { PathCard } from '../components/today/PathCard'
import { barFill } from '../lib/bar-fill'
import { CRATES, DAILY_QUESTS, DAILY_TOTAL, emptyState } from '../lib/quests'
import { ARC, ARC_LENGTH, ARC_LENGTHS, ARC_T, PATH, arcPoint } from '../lib/today-goals'

// the stub drops animated styles; run them so the drawn width can be read
jest.mock('react-native-reanimated', () => ({
  ...require('../../jest.reanimated').reanimatedStub(),
  useAnimatedStyle: (fn: () => object) => fn(),
  interpolateColor: () => '#000',
}))

const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style)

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
  it.each([0, 1, 2])('fills bars 1 to k completely at step %p of 3', async (i) => {
    await render(<Pips i={i} total={3} color="#000" />)
    expect(screen.getAllByTestId('pip-fill', { includeHiddenElements: true })).toHaveLength(i + 1)
    expect(screen.queryAllByTestId('pip-todo', { includeHiddenElements: true })).toHaveLength(2 - i)
  })
})

describe('the drawn width follows value / total', () => {
  it.each([0, 1 / 30, 0.5, 1])('ProgressBar and study Progress at %p', async (part) => {
    await render(
      <>
        <ProgressBar value={part} />
        <Progress testID="study" w={100} h={7} pct={part * 100} />
      </>,
    )
    const at = { includeHiddenElements: true }
    for (const id of ['progress-fill', 'study-fill']) {
      const s = StyleSheet.flatten(screen.getByTestId(id, at).props.style)
      expect(parseFloat(String(s.width))).toBeCloseTo(part * 100)
      expect(s.minWidth).toBe(part ? s.height : 0)
    }
  })

  it.each([0, 1, 2, DAILY_TOTAL])('Harvest with %p quests done', async (n) => {
    const state = { ...emptyState(new Date()), done: DAILY_QUESTS.slice(0, n).map((q) => q.id) }
    if (n === DAILY_TOTAL) state.done.push('circle-prayed')
    await render(<Harvest state={state} onClaim={jest.fn()} />)
    expect(parseFloat(String(style('hero-fill').width))).toBeCloseTo((n / DAILY_TOTAL) * 100)
  })

  it('ends the Harvest fill at the center of the crate it opens', async () => {
    await render(<Harvest state={emptyState(new Date())} onClaim={jest.fn()} />)
    const bar = style('hero-bar')
    for (const c of CRATES) {
      const crate = style(`crate-${c.tier}`)
      expect(Number(crate.left) + Number(crate.width) / 2).toBeCloseTo(
        Number(bar.left) + Number(bar.width) * (c.need / DAILY_TOTAL),
      )
    }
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
    expect(ARC_LENGTHS[ARC_T.indexOf(t)]).toBeCloseTo(lengthTo(t), 1)
    expect(arcPoint(0)).toEqual([...ARC.p0])
    await render(<PathCard step={step} message="m" doneCount={step} total={3} />)
    expect(screen.getByTestId('marker', { includeHiddenElements: true })).toBeTruthy()
    expect(ARC_LENGTHS[ARC_T.indexOf(t)]!).toBeLessThanOrEqual(ARC_LENGTH)
  })
})
