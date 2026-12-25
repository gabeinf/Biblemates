import { describe, expect, it } from '@jest/globals'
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

  it('keeps the packet and drops detail at small sizes', () => {
    const paths = (svg: string) => svg.split('<path').length
    const full = PA.packet('mixed', 20)
    const small = PA.packet('mixed', 10, true)
    expect(paths(small)).toBeLessThan(paths(full))
    expect(small).toContain('M5 8L8 5l3 3')
    expect(full).toContain('M5 8L8 5l3 3')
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
