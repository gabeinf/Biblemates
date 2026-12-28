// The layout contract every onboarding step is built on (components/onboarding/Screen): a body that scrolls if it must, and
// a footer pinned above the bottom inset, outside the scroll content, so the primary button is never clipped.
// Real geometry is measured in e2e/screens.spec.ts on three phone sizes; the home-indicator inset (which the web build
// cannot simulate) is checked here, at 34 and at 0, on the same three sizes.
import { Text } from 'react-native'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen, within } from '@testing-library/react-native'
import { BackChevron, Screen } from '../components/onboarding/Screen'
import { oc } from '../theme/onboarding'

let mockInset = 34
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default,
  useSafeAreaInsets: () => ({ top: 47, left: 0, right: 0, bottom: mockInset }),
}))
const mockWindow = { width: 375, height: 667 }
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ ...mockWindow, scale: 2, fontScale: 1 }),
}))

const PHONES = [
  { name: 'iPhone SE', width: 375, height: 667 },
  { name: 'iPhone 15', width: 393, height: 852 },
  { name: 'small Android', width: 360, height: 640 },
]

const flat = (style: unknown): Record<string, number> =>
  Object.assign({}, ...[style].flat(5).filter(Boolean))

describe.each(PHONES)('onboarding Screen on $name', (phone) => {
  beforeEach(() => {
    mockWindow.width = phone.width
    mockWindow.height = phone.height
  })

  it.each([34, 0])(
    'pins the footer above a bottom inset of %i: max(inset, 16) under it, 12 above',
    async (inset) => {
      mockInset = inset
      await render(
        <Screen footer={<Text>Primary</Text>}>
          <Text>Body</Text>
        </Screen>,
      )
      const footer = screen.getByTestId('onboarding-footer')
      expect(flat(footer.props.style)).toMatchObject({
        paddingBottom: Math.max(inset, 16),
        paddingTop: 12,
      })
    },
  )

  it('keeps the button out of the scrolling body, so it can never be cut off or scroll away', async () => {
    mockInset = 34
    await render(
      <Screen footer={<Text>Primary</Text>}>
        {Array.from({ length: 40 }, (_, i) => (
          <Text key={i}>Line {i}</Text>
        ))}
      </Screen>,
    )
    const footer = screen.getByTestId('onboarding-footer')
    expect(within(footer).getByText('Primary')).toBeTruthy()
    expect(within(footer).queryByText('Line 0')).toBeNull()
    // the footer is a sibling of the scrolling body, not inside it
    expect(
      within(screen.getByTestId('onboarding-body')).queryByTestId('onboarding-footer'),
    ).toBeNull()
    expect(within(screen.getByTestId('onboarding-body')).queryByText('Primary')).toBeNull()
  })

  it('hides the fields that scroll behind the footer over a keyboard', async () => {
    await render(
      <Screen keyboard footer={<Text>Primary</Text>}>
        <Text>Body</Text>
      </Screen>,
    )
    expect(flat(screen.getByTestId('onboarding-footer').props.style)).toMatchObject({
      backgroundColor: oc.paper,
    })
  })

  it('with no footer, the body itself clears the inset', async () => {
    mockInset = 34
    await render(
      <Screen>
        <Text>Cards</Text>
      </Screen>,
    )
    expect(flat(screen.getByTestId('onboarding-body').props.contentContainerStyle)).toMatchObject({
      paddingBottom: 34,
    })
  })

  it('has no global header or progress bar: the layout draws nothing but its own chrome', async () => {
    mockInset = 0
    await render(
      <Screen header={<BackChevron onPress={() => {}} />}>
        <Text>Body</Text>
      </Screen>,
    )
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.getAllByRole('button')).toHaveLength(1) // just the back chevron
  })
})
