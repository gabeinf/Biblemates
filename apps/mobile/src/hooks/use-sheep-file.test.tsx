import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { RiveFileFactory } from '@rive-app/react-native'

const { useSheepFile } = jest.requireActual<typeof import('./use-sheep-file')>('./use-sheep-file')
const fromSource = RiveFileFactory.fromSource as jest.MockedFunction<
  typeof RiveFileFactory.fromSource
>

const Probe = () => {
  const { file, failed } = useSheepFile()
  return <Text>{failed ? 'failed' : file ? 'ready' : 'loading'}</Text>
}

describe('useSheepFile', () => {
  it('tells a sheep the load failed, tries again for the next one, then shares one load', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    fromSource.mockRejectedValueOnce(new Error('bad riv'))
    const first = await render(<Probe />)
    expect(await screen.findByText('failed')).toBeTruthy()
    await first.unmount()

    await render(
      <>
        <Probe />
        <Probe />
        <Probe />
      </>,
    )
    expect(await screen.findAllByText('ready')).toHaveLength(3)
    expect(fromSource).toHaveBeenCalledTimes(2) // the failed load and one for all three
    warn.mockRestore()
  })
})
