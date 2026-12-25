import type { ReactNode } from 'react'
import { AccessibilityInfo, Text, View, type StyleProp, type TextStyle } from 'react-native'
import { rubik } from '../../../theme/pasture/stage'
import { sheetColors as c } from '../../../theme/pasture/sheets'
import { drawing } from '../art'
import { ArtImage } from '../parts/ArtImage'
import { useStage } from '../stage'
import { say } from '../store'

export const announce = (text: string) => AccessibilityInfo.announceForAccessibility(text)

/** The message line, read aloud too: its live region works on Android only. */
export function tell(text: string, ms?: number) {
  say(text, ms)
  announce(text)
}

/** Rubik at a design size. */
export function T({
  children,
  s,
  w = 600,
  color = c.title,
  line,
  style,
}: {
  children: ReactNode
  s: number
  w?: keyof typeof rubik
  color?: string
  /** Stays on one line: with larger text it shrinks rather than wraps. */
  line?: boolean
  style?: StyleProp<TextStyle>
}) {
  const { u } = useStage()
  return (
    <Text
      maxFontSizeMultiplier={1.2}
      numberOfLines={line ? 1 : undefined}
      adjustsFontSizeToFit={line}
      style={[{ fontFamily: rubik[w], fontSize: s * u, color }, style]}
    >
      {children}
    </Text>
  )
}

/** A drawing `h` design px high, as wide as that makes it. */
export function Art({ svg, h }: { svg: string; h: number }) {
  const a = drawing(svg)
  return <ArtImage svg={svg} size={(h * a.w) / a.h} />
}

/** The title and the line under it, on the box and food sheets. */
export function Heading({ title, sub, top }: { title: string; sub: string; top: number }) {
  const { u } = useStage()
  return (
    <View style={{ marginTop: top * u, paddingHorizontal: 24 * u, gap: 2 * u }}>
      <T s={18} w={800} style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T s={10.5} color={c.body} style={{ textAlign: 'center', lineHeight: 14 * u }}>
        {sub}
      </T>
    </View>
  )
}
