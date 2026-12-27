import { View, type StyleProp, type TextStyle } from 'react-native'
import { shapeOf, type Line, type Range, type Row } from '../../lib/reader-verses'

/** A highlighted or selected verse. `range` is its place in the whole text, without the space after it. */
export type Mark = { verse: number; range: Range; color: string }
/** The whole text in the order it is drawn; `style` where it differs from the text's own. */
export type Run = { text: string; style?: StyleProp<TextStyle> }
export type VerseMarksProps = {
  marks: readonly Mark[]
  runs: readonly Run[]
  lines: readonly Line[]
  /** The text's own style and width. */
  style: StyleProp<TextStyle>
  width: number
}

/** A soft shape behind one verse. */
export function Shape({
  verse,
  rows,
  left,
  right,
  width,
  color,
}: {
  verse: number
  rows: readonly Row[]
  left: number
  right: number
  width: number
  color: string
}) {
  return shapeOf(rows, left, right, width).map((p, i) => (
    <View
      key={i}
      testID={`mark-${verse}`}
      style={[p, { position: 'absolute', backgroundColor: color }]}
    />
  ))
}
