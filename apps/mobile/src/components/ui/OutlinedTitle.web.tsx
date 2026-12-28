import { useMemo } from 'react'
import { Text, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { qc } from '../../theme/quests'
import { rubik } from '../quests/parts'
import { fitOf, MAX_WIDTH, SPACING, STROKE, type OutlinedTitleProps } from './title'

const RULER = 100
let ruler: CanvasRenderingContext2D | null = null
/** How wide the title is at size 1. */
function wide(text: string) {
  ruler ??= document.createElement('canvas').getContext('2d')
  if (!ruler) return 0
  ruler.font = `${RULER}px ${rubik[800]}`
  return ruler.measureText(text).width / RULER + text.length * SPACING
}

/** The browser strokes text itself, so nothing here waits for Skia. */
export function OutlinedTitle({
  children,
  size: wanted,
  center,
  maxWidth = MAX_WIDTH,
  style,
}: OutlinedTitleProps) {
  const u = useDesignScale()
  const size = useMemo(
    () => wanted * fitOf(wide(children) * wanted, maxWidth),
    [children, wanted, maxWidth],
  )
  // the outline goes under the letters; React Native's types know neither property
  const stroke = {
    WebkitTextStrokeWidth: STROKE * u,
    WebkitTextStrokeColor: qc.outline,
    paintOrder: 'stroke fill',
    whiteSpace: 'pre',
  } as object
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={children}
      style={[center && { alignSelf: 'center' }, style]}
    >
      <Text
        testID="title-text"
        style={[
          {
            fontFamily: rubik[800],
            fontSize: size * u,
            letterSpacing: size * SPACING * u,
            color: qc.white,
          },
          stroke,
        ]}
      >
        {children}
      </Text>
    </View>
  )
}
