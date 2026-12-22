import { beforeEach, describe, expect, it } from '@jest/globals'
import { act, render, screen } from '@testing-library/react-native'
import { failure, riveViews, vmValues } from '../../jest.rive'
import { DEFAULT_LOOK, parseLook, ringColor } from '../lib/sheepLook'
import { SheepPfp } from './SheepPfp.native'

beforeEach(() => {
  failure.error = null
  riveViews.length = 0
})

describe('SheepPfp', () => {
  it('draws the still Pfp artboard with the look’s accessories on its ring', async () => {
    const look = { ...DEFAULT_LOOK, hat: 'crown', neck: 'bow', lashes: true, ring: 'iris' } as const
    await render(<SheepPfp look={look} size={36} />)
    expect(riveViews[0]).toMatchObject({ artboardName: 'Pfp', autoPlay: false })
    expect(vmValues).toMatchObject({
      'enum:hat': 'crown',
      'enum:neck': 'bow',
      'boolean:lashes': true,
    })
    expect(screen.getByTestId('sheep-pfp')).toHaveStyle({ backgroundColor: ringColor('iris') })
    expect(screen.queryByTestId('pfp-initial')).toBeNull()
  })

  it('redraws when the look changes: a still view only reads the look before its one frame', async () => {
    const { rerender } = await render(
      <SheepPfp look={{ ...DEFAULT_LOOK, hat: 'crown' }} size={36} />,
    )
    await rerender(<SheepPfp look={{ ...DEFAULT_LOOK, hat: 'party' }} size={36} />)
    expect(vmValues['enum:hat']).toBe('party')
  })

  it('shows the initial on the ring when the file or the view fails', async () => {
    failure.error = new Error('bad riv')
    const { unmount } = await render(<SheepPfp look={DEFAULT_LOOK} size={36} name="ruth" />)
    expect(screen.queryByTestId('rive-view')).toBeNull()
    expect(screen.getByTestId('pfp-initial')).toHaveTextContent('R')
    await unmount()

    failure.error = null
    await render(<SheepPfp look={DEFAULT_LOOK} size={36} />)
    await act(async () => (riveViews.at(-1)!.onError as () => void)())
    expect(screen.getByTestId('pfp-initial')).toHaveTextContent('W') // no name: the sheep's
  })

  it('draws plain Woolly for a friend whose stored look has unknown ids', async () => {
    await render(<SheepPfp look={parseLook({ hat: 'jetpack', wool: 'neon' })} size={36} />)
    expect(vmValues['enum:hat']).toBe('none')
  })
})
