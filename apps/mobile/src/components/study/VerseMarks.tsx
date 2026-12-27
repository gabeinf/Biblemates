import { memo, useMemo, useState } from 'react'
import { Text, View, type StyleProp, type TextStyle } from 'react-native'
import { findVerse, type Range } from '../../lib/reader-verses'
import { Shape, type Mark, type Run, type VerseMarksProps } from './VerseShape'

/** The runs between two offsets. A space at the end would not be measured, so a hard one stands in for it. */
function slice(runs: readonly Run[], [from, to]: Range) {
  const out: Run[] = []
  let at = 0
  for (const r of runs) {
    const text = r.text.slice(Math.max(0, from - at), Math.max(0, to - at))
    if (text) out.push({ ...r, text })
    at += r.text.length
    if (at >= to) break
  }
  const end = out.at(-1)
  if (end) end.text = end.text.replace(/ $/, ' ')
  return out
}

const Probe = ({
  runs,
  style,
  onWidth,
}: {
  runs: Run[]
  style: StyleProp<TextStyle>
  onWidth: (w: number) => void
}) => (
  <Text style={style} onLayout={(e) => onWidth(e.nativeEvent.layout.width)}>
    {runs.map((r, i) => (
      <Text key={i} style={r.style}>
        {r.text}
      </Text>
    ))}
  </Text>
)

/** React Native says which text is on a line, not where a word is, so what stands before the verse is measured unseen. */
const VerseMark = memo(function VerseMark({
  verse,
  from,
  to,
  color,
  runs,
  lines,
  style,
  width,
}: Omit<VerseMarksProps, 'marks'> & Omit<Mark, 'range'> & { from: number; to: number }) {
  const place = useMemo(() => {
    const p = findVerse(lines, [from, to])
    return p && { rows: p.rows, before: slice(runs, p.before), upTo: slice(runs, p.upTo) }
  }, [lines, runs, from, to])
  const [start, setStart] = useState<number | null>(null)
  const [end, setEnd] = useState<number | null>(null)
  if (!place) return null
  const left = place.before.length ? start : 0
  return (
    <>
      {left != null && end != null && (
        <Shape
          verse={verse}
          rows={place.rows}
          left={left}
          right={end}
          width={width}
          color={color}
        />
      )}
      <View
        testID={`probe-${verse}`}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        // wider than any line, so nothing wraps
        style={{ position: 'absolute', opacity: 0, width: width * 2, alignItems: 'flex-start' }}
      >
        {place.before.length > 0 && <Probe runs={place.before} style={style} onWidth={setStart} />}
        <Probe runs={place.upTo} style={style} onWidth={setEnd} />
      </View>
    </>
  )
})

const lengthOf = (parts: readonly { text: string }[]) =>
  parts.reduce((n, p) => n + p.text.length, 0)

/** Everything drawn behind the reader's text. Only marked verses cost anything. */
export function VerseMarks({ marks, lines, runs, style, width }: VerseMarksProps) {
  // After a change of text its lines arrive a moment later: nothing is drawn from the old ones.
  const fresh = useMemo(() => Math.abs(lengthOf(lines) - lengthOf(runs)) <= 1, [lines, runs])
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
    >
      {fresh &&
        marks.map(({ verse, range: [from, to], color }) => (
          <VerseMark key={verse} {...{ verse, from, to, color, lines, runs, style, width }} />
        ))}
    </View>
  )
}
