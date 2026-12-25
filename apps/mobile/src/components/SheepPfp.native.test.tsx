import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, render, screen } from '@testing-library/react-native'
import { AppState } from 'react-native'
import { failure, loading, riveViews, vmValues } from '../../jest.rive'
import { DEFAULT_LOOK, parseLook, ringColor } from '../lib/sheepLook'
import { SheepPfp, warmSheep } from './SheepPfp.native'

beforeEach(() => {
  failure.error = null
  loading.gate = null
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

  it('is the plain ring until the sheep is ready: no letter, not for a frame', async () => {
    let open: (v: unknown) => void = () => undefined
    loading.gate = new Promise((ok) => (open = ok))
    await render(<SheepPfp look={{ ...DEFAULT_LOOK, hat: 'halo', ring: 'iris' }} size={36} />)
    expect(screen.getByTestId('sheep-pfp')).toHaveStyle({ backgroundColor: ringColor('iris') })
    expect(screen.queryByTestId('pfp-initial')).toBeNull()
    expect(screen.queryByTestId('rive-view')).toBeNull()
    await act(async () => open(null))
    expect(screen.getByTestId('rive-view')).toBeTruthy()
    expect(screen.queryByTestId('pfp-initial')).toBeNull()
  })

  it('is there in the first render when that sheep was drawn or warmed before, whatever its ring', async () => {
    const straw = { ...DEFAULT_LOOK, hat: 'straw' } as const
    const flowers = { ...DEFAULT_LOOK, hat: 'flowers' } as const
    const { unmount } = await render(<SheepPfp look={straw} size={36} />)
    await unmount()
    await warmSheep([flowers])
    loading.gate = new Promise(() => undefined) // nothing new can load from here on
    await render(
      <>
        <SheepPfp look={{ ...straw, name: 'Pip', ring: 'iris' }} size={36} />
        <SheepPfp look={flowers} size={26} />
      </>,
    )
    expect(screen.getAllByTestId('rive-view')).toHaveLength(2)
  })

  it('redraws when the look changes: a still view only reads the look before its one frame', async () => {
    const { rerender } = await render(
      <SheepPfp look={{ ...DEFAULT_LOOK, hat: 'beanie' }} size={36} />,
    )
    await rerender(<SheepPfp look={{ ...DEFAULT_LOOK, hat: 'party' }} size={36} />)
    expect(vmValues['enum:hat']).toBe('party')
  })

  it('shows the initial on the ring only when the file or the view fails', async () => {
    failure.error = new Error('bad riv')
    const ruth = { ...DEFAULT_LOOK, wool: 'sky' } as const
    const { unmount } = await render(<SheepPfp look={ruth} size={36} name="ruth" />)
    expect(screen.queryByTestId('rive-view')).toBeNull()
    expect(screen.getByTestId('pfp-initial')).toHaveTextContent('R')
    await warmSheep() // never rejects
    await unmount()

    failure.error = null
    await render(<SheepPfp look={ruth} size={36} />)
    await act(async () => (riveViews.at(-1)!.onError as () => void)())
    expect(screen.getByTestId('pfp-initial')).toHaveTextContent('W') // no name: the sheep's
  })

  it('tries again when the app comes back, on the ring and without the letter', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener')
    failure.error = new Error('bad riv')
    await render(<SheepPfp look={{ ...DEFAULT_LOOK, wool: 'mint' }} size={36} />)
    expect(screen.getByTestId('pfp-initial')).toBeTruthy()
    failure.error = null
    const back = listen.mock.calls.filter(([type]) => type === 'change').at(-1)![1]
    await act(async () => back('active'))
    expect(screen.queryByTestId('pfp-initial')).toBeNull()
    expect(screen.getByTestId('rive-view')).toBeTruthy()
    listen.mockRestore()
  })

  it('draws plain Woolly for a friend whose stored look has unknown ids', async () => {
    await render(<SheepPfp look={parseLook({ hat: 'jetpack', wool: 'neon' })} size={36} />)
    expect(vmValues['enum:hat']).toBe('none')
  })
})
