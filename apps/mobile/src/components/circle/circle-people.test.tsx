import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { View } from 'react-native'
import { SHEEP_SLOTS, type TonightMember } from '../../lib/circle-fire'

jest.mock('../ui/LambView', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return {
    LambView: ({ mood, tint, size }: { mood: string; tint: unknown[]; size: number }) => (
      <View testID="lamb" accessibilityLabel={`${mood}:${tint.length}:${size}`} />
    ),
  }
})

import { Flock } from './CircleScene'
import { MembersRow } from './MembersRow'

const member = (i: number, lit: boolean, nudged = false): TonightMember => ({
  userId: `u${i}`,
  displayName: ['You', 'Rachel', 'Gideon', 'Naomi', 'Ezra', 'Lydia'][i],
  joinedAt: '2026-12-01T00:00:00Z',
  lit,
  litAt: lit ? '2026-12-19T19:40:00Z' : null,
  nudged,
})
const circle = (n: number, lit: number[], nudged: number[] = []) =>
  Array.from({ length: n }, (_, i) => member(i, lit.includes(i), nudged.includes(i)))

describe('Flock: one sheep per member', () => {
  it.each([1, 2, 3, 4, 5, 6])('draws %i sheep for a circle of that size', async (n) => {
    await render(<Flock members={circle(n, [0])} youId="u0" mood="idle" />)
    expect(screen.getAllByTestId('lamb')).toHaveLength(n)
  })

  it('puts the sleepers to sleep with a "z z", you included, and wakes the lit ones', async () => {
    await render(<Flock members={circle(4, [1, 2])} youId="u0" mood="proud" />)
    const moods = screen.getAllByTestId('lamb').map((l) => l.props.accessibilityLabel.split(':')[0])
    // drawn back row first, then the two beside the fire: members 3, 2, 0, 1
    expect(moods).toEqual(['sleepy', 'happy', 'sleepy', 'happy'])
    expect(screen.getAllByTestId('zz')).toHaveLength(2)
  })

  it('draws the fire over the back row and under the two beside it', async () => {
    const { toJSON } = await render(
      <Flock members={circle(3, [0])} youId="u0" mood="idle" fire={<View testID="fire" />} />,
    )
    const order = JSON.stringify(toJSON()).match(/sheep-main|sheep-\d|"fire"/g)
    expect(order).toEqual(['sheep-2', '"fire"', 'sheep-main', 'sheep-1'])
  })

  it('keeps every sheep off the logs and the bonfire flames, and you in one place', () => {
    const hits = (
      [x, y, w, h]: readonly number[],
      [l, t, r, b]: readonly [number, number, number, number],
    ) => x < r && x + w > l && y < b && y + h > t
    for (const [n, slots] of Object.entries(SHEEP_SLOTS)) {
      expect(slots).toHaveLength(Number(n))
      for (const slot of slots) {
        expect(hits(slot, [125, 157, 175, 230])).toBe(false) // flames at 1.25x
        expect(hits(slot, [120, 214, 180, 234])).toBe(false) // logs
      }
    }
    expect(SHEEP_SLOTS[1][0]).toEqual(SHEEP_SLOTS[2][0])
    for (let n = 2; n <= 6; n++) {
      expect(SHEEP_SLOTS[n][0][0]).toBeLessThan(150)
      expect(SHEEP_SLOTS[n][1][0]).toBeGreaterThan(150)
    }
  })

  it('wakes you with the main mood once you have lit the fire, and a circle of one shows one sheep', async () => {
    await render(<Flock members={circle(1, [0])} youId="u0" mood="proud" />)
    expect(screen.getByTestId('lamb').props.accessibilityLabel.split(':')[0]).toBe('proud')
    expect(screen.queryAllByTestId('zz')).toHaveLength(0)
  })

  it('shows just you, awake, before the circle has loaded', async () => {
    await render(<Flock members={[]} youId="u0" mood="idle" />)
    expect(screen.getAllByTestId('lamb')).toHaveLength(1)
    expect(screen.queryAllByTestId('zz')).toHaveLength(0)
  })

  it('darkens a sleeper: one more tint step than an awake sheep in the same slot', async () => {
    await render(<Flock members={circle(2, [0])} youId="u0" mood="idle" />)
    const [you, friend] = screen.getAllByTestId('lamb').map((l) => l.props.accessibilityLabel)
    expect(friend).toMatch(/^sleepy:/)
    expect(you).toMatch(/^idle:0:/)
  })
})

describe('MembersRow: nudges', () => {
  const youId = 'u0'

  it('nudges a sleeping friend and wakes the fire for you', async () => {
    const onPress = jest.fn()
    await render(<MembersRow members={circle(3, [])} youId={youId} onPress={onPress} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Rachel, asleep. Send a nudge' }))
    expect(onPress).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1' }))
    await fireEvent.press(screen.getByRole('button', { name: 'You, asleep. Light the fire' }))
    expect(onPress).toHaveBeenLastCalledWith(expect.objectContaining({ userId: 'u0' }))
  })

  it('locks a nudged friend: "Nudge sent", not pressable, labelled', async () => {
    const onPress = jest.fn()
    await render(<MembersRow members={circle(3, [], [1])} youId={youId} onPress={onPress} />)
    expect(screen.getByTestId('member-1-name')).toHaveTextContent('Nudge sent')
    const locked = screen.getByRole('button', { name: 'Rachel, nudge sent' })
    await fireEvent.press(locked)
    expect(onPress).not.toHaveBeenCalled()
    expect(screen.getByTestId('member-2-name')).toHaveTextContent('Gideon')
  })

  it('never locks a lit friend or you', async () => {
    await render(
      <MembersRow members={circle(3, [0, 1], [0, 1])} youId={youId} onPress={jest.fn()} />,
    )
    expect(screen.getByTestId('member-1-name')).toHaveTextContent('Rachel')
    expect(screen.getByTestId('member-0-name')).toHaveTextContent('You')
  })

  it('centres the row with gap 5 at six members and 14 below six', async () => {
    const { rerender } = await render(
      <MembersRow members={circle(6, [])} youId={youId} onPress={jest.fn()} />,
    )
    const style = () => screen.getByTestId('members-row').props.style
    const flat = () => Object.assign({}, ...[style()].flat(3))
    expect(flat()).toMatchObject({ justifyContent: 'center' })
    const gapSix = flat().gap
    await rerender(<MembersRow members={circle(5, [])} youId={youId} onPress={jest.fn()} />)
    expect(flat().gap / gapSix).toBeCloseTo(14 / 5)
  })
})
