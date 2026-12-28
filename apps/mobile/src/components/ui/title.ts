/** What both ways of drawing an outlined title share: OutlinedTitle.tsx, and .web.tsx for the browser. */
import type { StyleProp, ViewStyle } from 'react-native'

export type OutlinedTitleProps = {
  children: string
  /** Font size in design px. Grows with the phone's text size, up to 130%. */
  size: number
  center?: boolean
  /** The room it has, in design px: a longer title gets smaller letters. */
  maxWidth?: number
  style?: StyleProp<ViewStyle>
}
/** Design px, half of it outside the letters. */
export const STROKE = 3.5
/** Letter spacing, as a part of the size. */
export const SPACING = 0.01
export const MAX_SCALE = 1.3
/** The screen's 299 less a margin. */
export const MAX_WIDTH = 275

/** How much smaller letters `wide` px wide must be to stand in `room`. */
export const fitOf = (wide: number, room: number) => Math.min(1, room / wide)
