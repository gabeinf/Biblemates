import { useMemo, useState, useSyncExternalStore } from 'react'
import { Image, PixelRatio, Text, View, useWindowDimensions } from 'react-native'
import {
  loadData,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  type SkTypeface,
} from '@shopify/react-native-skia'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'
import { useDesignScale } from '../../hooks/use-design-scale'
import { qc } from '../../theme/quests'
import { rubik } from '../quests/parts'
import { fitOf, MAX_SCALE, MAX_WIDTH, SPACING, STROKE, type OutlinedTitleProps } from './title'

/** The font is asked for as the app starts, so it is there long before most titles. */
let face: SkTypeface | null = null
const waiting = new Set<() => void>()
loadData(Rubik_800ExtraBold_Italic, (d) => Skia.Typeface.MakeFreeTypeFaceFromData(d))
  .then((f) => {
    face = f
    waiting.forEach((tell) => tell())
  })
  .catch(() => undefined) // the plain letters stay
const subscribe = (tell: () => void) => {
  waiting.add(tell)
  return () => {
    waiting.delete(tell)
  }
}

/**
 * White italic letters on a dark outline, every big title of the app. React Native has no text stroke, so Skia draws it, one
 * real stroke, into an image that costs no canvas. Until that is on the screen the same letters stand there with a shadow.
 */
export function OutlinedTitle({
  children,
  size,
  center,
  maxWidth = MAX_WIDTH,
  style,
}: OutlinedTitleProps) {
  const u = useDesignScale()
  const { fontScale } = useWindowDimensions()
  const font = useSyncExternalStore(subscribe, () => face)
  const big = size * Math.min(fontScale, MAX_SCALE)
  const title = useMemo(
    () => font && draw(font, children, big, u, maxWidth),
    [font, children, big, u, maxWidth],
  )
  const [shown, setShown] = useState<string | null>(null)
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={children}
      style={[center && { alignSelf: 'center' }, { width: title?.width }, style]}
    >
      <Text
        testID="title-text"
        allowFontScaling={false}
        numberOfLines={1}
        ellipsizeMode="clip"
        style={{
          fontFamily: rubik[800],
          fontSize: (title?.size ?? big) * u,
          letterSpacing: (title?.size ?? big) * SPACING * u,
          color: qc.white,
          textShadowColor: qc.outline,
          textShadowOffset: { width: 0, height: 0 },
          textShadowRadius: STROKE * u,
          opacity: title && shown === title.uri ? 0 : 1,
        }}
      >
        {children}
      </Text>
      {title && (
        <Image
          testID="title-drawing"
          accessible={false}
          source={{ uri: title.uri }}
          fadeDuration={0}
          onLoad={() => setShown(title.uri)}
          style={{
            position: 'absolute',
            left: -title.edge,
            top: -title.edge,
            width: title.width + 2 * title.edge,
            height: title.height + 2 * title.edge,
          }}
        />
      )}
    </View>
  )
}

function draw(face: SkTypeface, text: string, wanted: number, u: number, maxWidth: number) {
  const wide = (size: number) => {
    const font = Skia.Font(face, size)
    // the letters' true widths: hinted ones are whole px of this small size
    font.setLinearMetrics(true)
    font.setSubpixel(true)
    const ids = font.getGlyphIDs(text),
      widths = font.getGlyphWidths(ids)
    return { font, ids, widths, all: widths.reduce((n, w) => n + w + size * SPACING, 0) }
  }
  const size = wanted * fitOf(wide(wanted).all, maxWidth)
  const { font, ids, widths, all } = wide(size)
  const px = PixelRatio.get() * u,
    m = font.getMetrics(),
    high = m.descent - m.ascent, // the line a Text of this size has
    edge = STROKE + size * 0.2 // the slant leans out of the last letter's box
  let x = 0
  const at = widths.map((w) => {
    const p = { x, y: 0 }
    x += w + size * SPACING
    return p
  })
  const s = Skia.Surface.Make(Math.ceil((all + 2 * edge) * px), Math.ceil((high + 2 * edge) * px))
  if (!s) return null
  const c = s.getCanvas(),
    ink = Skia.Paint()
  c.scale(px, px)
  ink.setAntiAlias(true)
  ink.setStyle(PaintStyle.Stroke)
  ink.setStrokeWidth(STROKE)
  ink.setStrokeJoin(StrokeJoin.Miter)
  ink.setStrokeMiter(4)
  ink.setStrokeCap(StrokeCap.Butt)
  ink.setColor(Skia.Color(qc.outline))
  c.drawGlyphs(ids, at, edge, edge - m.ascent, font, ink)
  ink.setStyle(PaintStyle.Fill)
  ink.setColor(Skia.Color(qc.white))
  c.drawGlyphs(ids, at, edge, edge - m.ascent, font, ink)
  s.flush()
  return {
    uri: `data:image/png;base64,${s.makeImageSnapshot().encodeToBase64()}`,
    size,
    width: all * u,
    height: high * u,
    edge: edge * u,
  }
}
