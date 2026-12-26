import { describe, expect, it } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { StatChip } from './parts'

describe('a chip on the Study header', () => {
  const chip = async (value: number | null | undefined) => {
    await render(<StatChip testID="chip" icon="flame" value={value} label="Streak" />)
    const el = screen.getByTestId('chip', { includeHiddenElements: true })
    return { el, opacity: StyleSheet.flatten(el.props.style).opacity }
  }

  it('shows its number, also a real 0', async () => {
    expect((await chip(0)).el).toHaveTextContent('0')
  })
  it('keeps its place unseen while the number is not known: never an icon beside a gap', async () => {
    const { el, opacity } = await chip(undefined)
    expect(opacity).toBe(0)
    expect(el.props.accessible).toBe(false)
  })
  it('is a dash once asking has failed', async () => {
    const { el, opacity } = await chip(null)
    expect(opacity).toBe(1)
    expect(el).toHaveTextContent('–')
  })
})
