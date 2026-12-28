import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { endsOf, SoftScroll } from './SoftScroll'

describe('soft ends', () => {
  it('fade only where there is more, and come on over 16 pt', () => {
    expect(endsOf(0, 300, 900)).toEqual([0, 1]) // at the top
    expect(endsOf(8, 300, 900)).toEqual([0.5, 1])
    expect(endsOf(300, 300, 900)).toEqual([1, 1])
    expect(endsOf(600, 300, 900)).toEqual([1, 0]) // at the bottom
  })
  it('stay away from a list that fits, one pulled past its end, and one not measured yet', () => {
    expect(endsOf(0, 300, 200)).toEqual([0, 0])
    expect(endsOf(-40, 300, 900)).toEqual([0, 1])
    expect(endsOf(640, 300, 900)).toEqual([1, 0])
    expect(endsOf(0, 0, 900)).toEqual([0, 0])
  })
  it('let touches through and leave the caller its own events', async () => {
    const onScroll = jest.fn()
    await render(
      <SoftScroll testID="list" color="#FFFFFF" onScroll={onScroll}>
        <Text>row</Text>
      </SoftScroll>,
    )
    await fireEvent.scroll(screen.getByTestId('list'), {
      nativeEvent: { contentOffset: { x: 0, y: 9 } },
    })
    expect(onScroll).toHaveBeenCalledTimes(1)
    for (const id of ['fade-first', 'fade-last'])
      expect(screen.getByTestId(id).props.pointerEvents).toBe('none')
  })
})
