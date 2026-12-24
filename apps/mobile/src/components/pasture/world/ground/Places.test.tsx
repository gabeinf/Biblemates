import { describe, expect, it } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { fresh } from '@biblemates/pasture'
import { stageOf } from '../../stage'
import { openFarm, ui } from '../../store'
import { Places } from './Places'

const NOW = Date.UTC(2026, 11, 23, 11)
const stage = stageOf({ width: 393, height: 852 }, { top: 59, bottom: 34 })

describe('places for a screen reader', () => {
  it('are buttons that do what a tap does, one place at a time', async () => {
    openFarm({
      state: {
        ...fresh(Math.floor((NOW / 1000 - 6 * 3600) / 86400)),
        intro: 1,
        barn: 1,
        wellok: 1,
        g: 99,
      },
      clock: { now: NOW, offset: 0, goals: 0, at: Date.now() },
    })
    await render(<Places stage={stage} />)
    expect(screen.queryByLabelText('Tubal’s tool shop')).toBeNull()
    await fireEvent(screen.getByRole('button', { name: 'Market box' }), 'accessibilityTap')
    expect(ui().sheet).toEqual({ k: 'box' })
  })
})
