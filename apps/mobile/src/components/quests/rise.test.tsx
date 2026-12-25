import { expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { Rise } from './parts'

jest.mock('react-native-reanimated', () => ({
  ...(
    jest.requireActual('../../../jest.reanimated') as { reanimatedStub: () => object }
  ).reanimatedStub(),
  useAnimatedStyle: (style: () => object) => style(),
}))

const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style)

it('rises with the first screen of an app start only, and is never see-through', async () => {
  const { unmount } = await render(
    <>
      <Rise testID="a" index={0} />
      <Rise testID="b" index={3} />
    </>,
  )
  for (const id of ['a', 'b']) {
    expect(style(id).transform).not.toEqual([{ translateY: 0 }])
    expect(style(id)).not.toHaveProperty('opacity')
  }
  await unmount()
  await render(<Rise testID="next-tab" index={0} />)
  expect(style('next-tab').transform).toEqual([{ translateY: 0 }])
})
