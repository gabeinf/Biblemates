import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Guided from '../app/(main)/guided'
import Reflect from '../app/(main)/reflect'

const refetchCs = jest.fn()
const refetchMembers = jest.fn()
let mockCs: Record<string, unknown>
let mockMembers: Record<string, unknown>

jest.mock('expo-router', () => ({ useRouter: () => ({}), useLocalSearchParams: () => ({ mode: 'day' }) }))
jest.mock('../hooks/queries', () => ({
  useCircle: () => ({ id: 'c1', name: 'Circle' }),
  useCircleStudy: () => mockCs,
  useMembers: () => mockMembers,
  useCreateReflection: () => ({ mutate: jest.fn(), isPending: false }),
}))
jest.mock('../components/guided/GuidedShell', () => ({ GuidedShell: () => null }))
jest.mock('../components/ui/LambView', () => ({ LambView: () => null }))

const failed = (refetch: unknown) => ({ isError: true, isPending: false, data: undefined, refetch })

describe('guided and reflect error states', () => {
  it('guided shows retry when the study query fails and refetches it', async () => {
    mockCs = failed(refetchCs)
    mockMembers = { isError: false, isPending: false, data: [] }
    await render(<Guided />)
    await fireEvent.press(screen.getByText('Try again'))
    expect(refetchCs).toHaveBeenCalledTimes(1)
    expect(refetchMembers).not.toHaveBeenCalled()
  })

  it('guided shows retry when the members query fails and refetches it', async () => {
    mockCs = { isError: false, isPending: false, data: undefined, refetch: refetchCs }
    mockMembers = failed(refetchMembers)
    await render(<Guided />)
    await fireEvent.press(screen.getByText('Try again'))
    expect(refetchMembers).toHaveBeenCalledTimes(1)
  })

  it('reflect shows retry when the study query fails', async () => {
    refetchCs.mockClear()
    mockCs = failed(refetchCs)
    await render(<Reflect />)
    await fireEvent.press(screen.getByText('Try again'))
    expect(refetchCs).toHaveBeenCalledTimes(1)
  })
})
