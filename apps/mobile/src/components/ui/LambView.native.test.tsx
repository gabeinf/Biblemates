import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import { failure, loading, riveViews, vmValues } from '../../../jest.rive'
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

afterEach(() => {
  loading.gate = null
})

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

  it.each([true, false])(
    'is never plain Woolly while a dressed sheep loads (reduced motion: %s)',
    async (reduce) => {
      mockReduce = reduce
      failure.error = null
      loading.gate = Promise.resolve()
      const crown = { ...DEFAULT_LOOK, hat: 'crown' } as const
      // the static art is the only thing that draws a `lamb-shade`
      const { unmount } = await render(<LambView view="front" look={crown} shade={0.2} />)
      expect(screen.queryByTestId('lamb-shade')).toBeNull()
      expect(screen.getByLabelText('A lamb')).toBeTruthy() // its place is kept
      await unmount()
      await render(<LambView view="front" look="default" shade={0.2} />)
      expect(screen.getByTestId('lamb-shade')).toBeTruthy()
    },
  )

  it('is darker in the shade, as Rive and as the static art', async () => {
    mockReduce = false
    failure.error = null
    await render(<LambView view="front" shade={0.16} />)
    expect(vmValues['color:tint_ffffff']).toBe(0xffd6d6d6 | 0)
    mockReduce = true
    await render(<LambView view="front" shade={0.16} />)
    expect(screen.getByTestId('lamb-shade')).toHaveStyle({ opacity: 0.16 })
  })

  it('holds a dressed sheep still under reduce-motion, and follows a new pick', async () => {
    mockReduce = true
    failure.error = null
    riveViews.length = 0
    const { rerender } = await render(
      <LambView view="front" look={{ ...DEFAULT_LOOK, hat: 'crown' }} />,
    )
    expect(riveViews.at(-1)).toMatchObject({ autoPlay: false })
    expect(vmValues['enum:hat']).toBe('crown')
    await rerender(<LambView view="front" look={{ ...DEFAULT_LOOK, hat: 'party' }} />)
    expect(vmValues['enum:hat']).toBe('party')
  })

  it.each([
    ['plain Woolly under reduce-motion', 'front', true, null, 'none'],
    ['side view', 'side', false, null, 'crown'],
    ['a failed load', 'front', false, new Error('bad riv'), 'crown'],
    ['a failed load under reduce-motion', 'front', true, new Error('bad riv'), 'crown'],
  ] as const)('renders static art for %s', async (_n, view, reduce, error, hat) => {
    mockReduce = reduce
    failure.error = error
    await render(
      <LambView view={view} look={hat === 'none' ? 'default' : { ...DEFAULT_LOOK, hat }} />,
    )
    expect(screen.queryByTestId('rive-view')).toBeNull()
    expect(screen.getByLabelText('A lamb')).toBeTruthy()
    expect(screen.queryByTestId('sheep-pfp')).toBeNull() // the full art, never an avatar-style head
    failure.error = null
  })
})
