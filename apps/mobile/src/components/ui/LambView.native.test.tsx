import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import { failure, vmValues } from '../../../jest.rive'
import { setMyLook } from '../../lib/look-store'
import { DEFAULT_LOOK } from '../../lib/sheepLook'
import { LambView } from './LambView.native'

let mockReduce = false
jest.mock('react-native-reanimated', () => ({
  ...(
    jest.requireActual('../../../jest.reanimated') as { reanimatedStub: () => object }
  ).reanimatedStub(),
  useReducedMotion: () => mockReduce,
}))

describe('native LambView', () => {
  it('plays the Rive sheep on the front view', async () => {
    mockReduce = false
    failure.error = null
    await render(<LambView view="front" />)
    expect(screen.getByTestId('rive-view')).toBeTruthy()
  })

  it('wears a given look, the player’s own only when asked for, and plain Woolly otherwise', async () => {
    mockReduce = false
    failure.error = null
    setMyLook({ ...DEFAULT_LOOK, hat: 'party' })
    await render(<LambView view="front" look={{ ...DEFAULT_LOOK, hat: 'crown', lashes: true }} />)
    expect(vmValues).toMatchObject({ 'enum:hat': 'crown', 'boolean:lashes': true })
    await render(<LambView view="front" />)
    expect(vmValues).toMatchObject({ 'enum:hat': 'none', 'boolean:lashes': false })
    await render(<LambView view="front" look="mine" />)
    expect(vmValues['enum:hat']).toBe('party')
    await render(<LambView view="front" look="default" />)
    expect(vmValues['enum:hat']).toBe('none')
    setMyLook(DEFAULT_LOOK)
  })

  it('is darker in the shade, as Rive and as the static art', async () => {
    mockReduce = false
    failure.error = null
    await render(<LambView view="front" shade={0.16} />)
    expect(vmValues['color:tint_ffffff']).toBe(0xffd6d6d6 | 0)
    mockReduce = true
    await render(<LambView view="front" shade={0.16} />)
    expect(screen.getByTestId('lamb-shade')).toHaveStyle({ opacity: 0.16 })
  })

  it.each([
    ['reduce-motion', 'front', true, null],
    ['side view', 'side', false, null],
    ['a failed load', 'front', false, new Error('bad riv')],
  ] as const)('renders static art for %s', async (_n, view, reduce, error) => {
    mockReduce = reduce
    failure.error = error
    await render(<LambView view={view} look={{ ...DEFAULT_LOOK, hat: 'crown' }} />)
    expect(screen.queryByTestId('rive-view')).toBeNull()
    expect(screen.getByLabelText('A lamb')).toBeTruthy()
    expect(screen.queryByTestId('sheep-pfp')).toBeNull() // the full art, never an avatar-style head
    failure.error = null
  })
})
