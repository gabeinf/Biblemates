/** Where things are. Every number is in design px: the design is 299 wide. */
import { useMemo } from 'react'
import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BN, COLS, GY, TH, TOWN, TW } from '@biblemates/pasture'
import { TAB, tabScale } from '../../theme/tab-bar'
import type { Place } from './store'

export type Stage = {
  /** Points per design px. */
  u: number
  /** Always 299. */
  width: number
  height: number
  /** Extra room under the status bar. What the design puts at y goes to y + top. */
  top: number
  /** The tab bar with the home indicator. */
  bar: number
  /** Under 600 high: the compact versions of the big scenes. */
  short: boolean
  /** The camera's y: `min` at rest, `max` on phones too short to show every row. */
  pan: { min: number; max: number }
}

export function stageOf(
  size: { width: number; height: number },
  insets: { top: number; bottom: number },
): Stage {
  const u = size.width / 299,
    height = size.height / u,
    top = Math.max(0, insets.top / u - 10),
    shift = Math.min(top, 20, Math.max(0, height - 627))
  return {
    u,
    width: 299,
    height,
    top,
    bar: (TAB.content * tabScale(size.width) + insets.bottom) / u,
    short: height < 600,
    pan: { min: -shift || 0, max: Math.max(-shift || 0, 622 - height) },
  }
}

export function useStage(): Stage {
  const { width, height } = useWindowDimensions()
  const { top, bottom } = useSafeAreaInsets()
  return useMemo(() => stageOf({ width, height }, { top, bottom }), [width, height, top, bottom])
}

/** Guide step from which the road to town is open. */
export const GUIDE_TOWN = 12
export const WORLD = COLS * TW
/** Left edge of the view: how far it goes, and where it starts. */
export const camRange = (place: Place): [number, number] =>
  place === 'town' ? [0, 184] : [TOWN * TW + 24, WORLD - 299 + 60]
export const camStart = (place: Place) => (place === 'town' ? 184 : WORLD - 299 + 34)
/** The tile under a world point, and the world point of a tile's corner. */
export const tileAt = (x: number, y: number): [number, number] => [
  Math.floor(x / TW),
  Math.floor((y - GY) / TH),
]
export const cornerOf = (c: number, r: number): [number, number] => [c * TW, GY + r * TH]
/** The middle of the player's house, in the world. */
export const HOUSE_DOOR = BN * TW + 42

/** Order inside the world. Whatever stands on a row uses `Z.row(r)`, a walker `Z.row(r) + 1`. */
export const Z = { land: 0, soil: 1, flat: 2, still: 3, row: (r: number) => 20 + r * 10, fx: 390 }

/** Every tile from a to b, both included: a fast finger skips some between two samples. */
export function tilesBetween(
  [a, b]: [number, number],
  [c, r]: [number, number],
): [number, number][] {
  const n = Math.max(Math.abs(c - a), Math.abs(r - b), 1)
  return Array.from({ length: n + 1 }, (_, i) => [
    Math.round(a + ((c - a) * i) / n),
    Math.round(b + ((r - b) * i) / n),
  ])
}
