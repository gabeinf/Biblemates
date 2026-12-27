import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import { PA } from '@biblemates/pasture'
import { SeedIcon } from './SeedIcon'

// Jest runs from apps/mobile.
const files = (dir: string): string[] =>
  require('fs')
    .readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((f: string) => `${dir}/${f}`)

describe('SeedIcon', () => {
  it('draws the mixed seeds packet, labelled for screen readers', async () => {
    await render(<SeedIcon size={24} />)
    expect(screen.getByRole('image', { name: 'Seed' })).toBeTruthy()
  })

  it('always draws the full packet of that crop, at least 18 wide', async () => {
    const packet = jest.spyOn(PA, 'packet')
    await render(<SeedIcon crop="carrot" size={9} />)
    const [crop, width, small] = packet.mock.calls[0]
    expect([crop, small]).toEqual(['carrot', undefined])
    expect(width).toBeGreaterThanOrEqual(18)
    packet.mockRestore()
  })

  it('never brings an almond icon back', () => {
    const code = files('src').filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    const almondArt = code.filter((f) =>
      /\bAlmond\b|qc\.almond|almond(Hi|Shade|Line)?:|🌰/.test(
        require('fs').readFileSync(f, 'utf8'),
      ),
    )
    expect(almondArt).toEqual([])
    expect(files('assets').filter((f) => /almond|seed/i.test(f))).toEqual([])
  })
})
