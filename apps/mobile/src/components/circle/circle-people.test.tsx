import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, View } from 'react-native'
import { circleNow } from '../../lib/circle-people'

jest.mock('../ui/LambView', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return {
    LambView: ({ mood, tint, size }: { mood: string; tint?: unknown[]; size: number }) => (
      <View testID="lamb" accessibilityLabel={`${mood}:${tint?.length ?? 0}:${size}`} />
    ),
  }
})

import { Flock } from './CircleScene'
import { FireCard } from './FireCard'
import { MembersRow } from './MembersRow'

const NAMES = ['Ruth', 'Rachel', 'Gideon', 'Naomi', 'Ezra', 'Lydia', 'Boaz', 'Hannah']
const circle = (n: number, lit: number[], rest: number[] = []) =>
  circleNow(
    Array.from({ length: n }, (_, i) => ({
      id: `u${i}`,
      name: NAMES[i],
      in: lit.includes(i),
      counts: !rest.includes(i),
      rest: rest.includes(i),
    })),
    'u0',
  )
const seats = (n: number, lit: number[]) => circle(n, lit).seats
const nobody = () => false

describe('Flock: one sheep per member', () => {
  it.each([1, 2, 3, 4, 5, 6])('draws %i sheep for a circle of that size', async (n) => {
    await render(<Flock seats={seats(n, [0])} youId="u0" mood="idle" />)
    expect(screen.getAllByTestId('lamb')).toHaveLength(n)
  })

  it('puts the sleepers to sleep with a "z z", you included, and wakes the lit ones', async () => {
    await render(<Flock seats={seats(4, [1, 2])} youId="u0" mood="proud" />)
    const moods = screen.getAllByTestId('lamb').map((l) => l.props.accessibilityLabel.split(':')[0])
    // drawn back row first, then the two beside the fire: members 3, 2, 0, 1
    expect(moods).toEqual(['sleepy', 'happy', 'sleepy', 'happy'])
    expect(screen.getAllByTestId('zz')).toHaveLength(2)
  })

  it('draws the fire over the back row and under the two beside it', async () => {
    const { toJSON } = await render(
      <Flock seats={seats(3, [0])} youId="u0" mood="idle" fire={<View testID="fire" />} />,
    )
    const order = JSON.stringify(toJSON()).match(/sheep-main|sheep-\d|"fire"/g)
    expect(order).toEqual(['sheep-2', '"fire"', 'sheep-main', 'sheep-1'])
  })

  it('an old circle of eight: six at the fire, and "+2" for the others', async () => {
    await render(<Flock seats={seats(8, [0])} youId="u0" mood="idle" />)
    expect(screen.getAllByTestId('lamb')).toHaveLength(6)
    expect(screen.getByTestId('more')).toHaveTextContent('+2')
  })

  it('wakes you with the main mood once you have lit the fire, and a circle of one shows one sheep', async () => {
    await render(<Flock seats={seats(1, [0])} youId="u0" mood="proud" />)
    expect(screen.getByTestId('lamb').props.accessibilityLabel.split(':')[0]).toBe('proud')
    expect(screen.queryAllByTestId('zz')).toHaveLength(0)
  })

  it('shows just you, awake, before the circle has loaded', async () => {
    await render(<Flock seats={[]} youId="u0" mood="idle" />)
    expect(screen.getAllByTestId('lamb')).toHaveLength(1)
    expect(screen.queryAllByTestId('zz')).toHaveLength(0)
  })

  it('a friend without a saved look is the same default sheep as in the row, not a darker one', async () => {
    await render(<Flock seats={seats(2, [0])} youId="u0" mood="idle" />)
    const [you, friend] = screen.getAllByTestId('lamb').map((l) => l.props.accessibilityLabel)
    expect(friend).toMatch(/^sleepy:0:/)
    expect(you).toMatch(/^idle:0:/)
  })
})

describe('MembersRow: nudges', () => {
  it('nudges a sleeping friend and wakes the fire for you', async () => {
    const onPress = jest.fn()
    await render(<MembersRow now={circle(3, [])} nudged={nobody} onPress={onPress} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Rachel, asleep. Send a nudge' }))
    expect(onPress).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1' }))
    await fireEvent.press(screen.getByRole('button', { name: 'You, asleep. Light the fire' }))
    expect(onPress).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'u0' }))
  })

  it('locks a nudged friend for the day, a resting one too: "Nudged", not pressable, labelled', async () => {
    const onPress = jest.fn()
    await render(
      <MembersRow now={circle(3, [], [2])} nudged={(id) => id !== 'u0'} onPress={onPress} />,
    )
    for (const [i, name] of [
      [1, 'Rachel'],
      [2, 'Gideon'],
    ] as const) {
      expect(screen.getByTestId(`member-${i}-name`)).toHaveTextContent('Nudged')
      await fireEvent.press(screen.getByRole('button', { name: `${name}, nudge sent` }))
    }
    expect(onPress).not.toHaveBeenCalled()
  })

  it('never locks a lit friend or you', async () => {
    await render(<MembersRow now={circle(3, [1])} nudged={() => true} onPress={jest.fn()} />)
    expect(screen.getByTestId('member-1-name')).toHaveTextContent('Rachel')
    expect(screen.getByTestId('member-0-name')).toHaveTextContent('You')
  })

  it('someone resting is said to rest, and never to have missed', async () => {
    await render(<MembersRow now={circle(2, [0], [1])} nudged={nobody} onPress={jest.fn()} />)
    expect(screen.getByRole('button', { name: 'Rachel, resting. Send a nudge' })).toBeTruthy()
  })
})

describe('FireCard', () => {
  const card = (n: number, lit: number[], rest: number[] = []) =>
    render(<FireCard now={circle(n, lit, rest)} onInvite={mockInvite} onStreak={mockStreak} />)
  const mockInvite = jest.fn()
  const mockStreak = jest.fn()

  it('opens the streak by its flame, also alone, where no day count shows', async () => {
    await card(1, [])
    await fireEvent.press(screen.getByRole('button', { name: 'Streak' }))
    expect(mockStreak).toHaveBeenCalledTimes(1)
    expect(mockInvite).not.toHaveBeenCalled()
  })

  it('has a pip for everyone the day waits for, and none for who rests', async () => {
    await card(4, [0, 1], [3])
    expect(screen.getByLabelText('2 of 3 lit').children).toHaveLength(3)
    expect(screen.getByText('2 of 3 are in')).toBeTruthy()
    expect(screen.queryByText('Invite a friend')).toBeNull()
  })

  it('alone, the words end before the button starts, and the button keeps its width at any text size', async () => {
    await card(1, [])
    const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style)
    const words = StyleSheet.flatten(screen.getByTestId('fire-title').parent!.props.style)
    const button = flat('invite')
    const u = Number(button.top) / 11
    expect(Number(words.left) + Number(words.width)).toBeLessThan(
      275 * u - Number(button.right) - Number(button.width),
    )
    for (const text of ['Invite a friend', 'Tonight’s fire', 'One study lights it'])
      expect(screen.getByText(text).props.adjustsFontSizeToFit).toBe(true)
  })

  it('alone it is your fire, and the way on is a friend', async () => {
    await card(1, [0])
    expect(screen.getByText('Your fire is lit.')).toBeTruthy()
    expect(screen.queryByTestId('pips')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Invite a friend' }))
    expect(mockInvite).toHaveBeenCalledTimes(1)
  })
})
