import { useMemo } from 'react'
import { Image, PixelRatio, View, type StyleProp, type ViewStyle } from 'react-native'
import {
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  useTypeface,
  type SkTypeface,
} from '@shopify/react-native-skia'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'
import { stageColors as sc } from '../../../theme/pasture/stage'
import { useStage } from '../stage'

const STROKE = 3.5

/** White on a dark outline, like every big title of the design (`.otl`). Baked to an image, so it costs no canvas. */
export function OutlinedTitle({
  children,
  size,
  color = sc.white,
  style,
}: {
  children: string
  /** Font size in design px. */
  size: number
  color?: string
  style?: StyleProp<ViewStyle>
}) {
  const { u } = useStage()
  const face = useTypeface(Rubik_800ExtraBold_Italic)
  const title = useMemo(
    () => face && draw(face, children, size, u, color),
    [face, children, size, u, color],
  )
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={children}
      style={[{ height: size * 1.25 * u, width: title?.width }, style]}
    >
      {title && (
        <Image
          accessible={false}
          source={{ uri: title.uri }}
          style={{
            position: 'absolute',
            left: -title.edge,
            top: -title.edge,
            width: title.width + 2 * title.edge,
            height: size * 1.25 * u + 2 * title.edge,
          }}
        />
      )}
    </View>
  )
}

function draw(face: SkTypeface, text: string, size: number, u: number, color: string) {
  const px = PixelRatio.get() * u,
    font = Skia.Font(face, size),
    ids = font.getGlyphIDs(text),
    widths = font.getGlyphWidths(ids),
    m = font.getMetrics(),
    high = size * 1.25,
    base = (high - (m.descent - m.ascent)) / 2 - m.ascent,
    edge = STROKE + size * 0.2 // the slant leans out of the last letter's box
  let x = 0
  const at = widths.map((w) => {
    const p = { x, y: 0 }
    x += w + size * 0.01
    return p
  })
  const s = Skia.Surface.Make(Math.ceil((x + 2 * edge) * px), Math.ceil((high + 2 * edge) * px))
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
  ink.setColor(Skia.Color(sc.outline))
  c.drawGlyphs(ids, at, edge, edge + base, font, ink)
  ink.setStyle(PaintStyle.Fill)
  ink.setColor(Skia.Color(color))
  c.drawGlyphs(ids, at, edge, edge + base, font, ink)
  s.flush()
  return {
    uri: `data:image/png;base64,${s.makeImageSnapshot().encodeToBase64()}`,
    width: x * u,
    edge: edge * u,
  }
}
