/** Words that arrive two letters at a time. The whole line holds its place, and is what a screen reader hears. */
import { useEffect, useState } from 'react'
import { Text, type StyleProp, type TextStyle } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

export function Typed({
  text,
  ms,
  full,
  onDone,
  style,
}: {
  text: string
  /** Between steps. */
  ms: number
  /** Show it all now. */
  full: boolean
  onDone: () => void
  style: StyleProp<TextStyle>
}) {
  const still = useReducedMotion()
  const [n, setN] = useState(0)
  const all = full || still || n >= text.length
  useEffect(() => {
    if (all) return onDone()
    const t = setInterval(() => setN((k) => k + 2), ms)
    return () => clearInterval(t)
  }, [all, ms, onDone])
  return (
    <Text maxFontSizeMultiplier={1.2} accessibilityLabel={text} style={style}>
      {all ? text : text.slice(0, n)}
      {!all && <Text style={{ color: 'transparent' }}>{text.slice(n)}</Text>}
    </Text>
  )
}
