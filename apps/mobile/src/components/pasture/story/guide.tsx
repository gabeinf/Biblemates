import type { Farm, Tool } from '@biblemates/pasture'
import type { Stage } from '../stage'

/** What Hud's guide card shows. `mat`: the wood and stone bars of the house or the well. `note` replaces have/of (a wait). */
export type GuideStep = {
  t: string
  s: string
  icon: string
  have: number
  of: number
  tool?: Tool
  mat?: 'barn' | 'well'
  note?: string
}
/** The step the player is on, or null after the last one. Card 9. */
export const guideStep = (_: Farm): GuideStep | null => null

/** Arrows and hints over the world, in views. Card 9. */
export function Guide() {
  return null
}
/** Dashed tiles and arrows in the world, in Skia. Card 9. */
export function GuideLayer(_: { stage: Stage }) {
  return null
}
