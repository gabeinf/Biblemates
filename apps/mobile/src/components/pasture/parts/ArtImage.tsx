import { useMemo } from 'react'
import { Image, View, type StyleProp, type ViewStyle } from 'react-native'
import { bake, drawing } from '../art'
import { useStage } from '../stage'

/** A still drawing in a view, baked once per size. `size` is its width in design px (its own by default). Give a `label` only if nothing beside it says the same. */
export function ArtImage({
  svg,
  size,
  label,
  style,
}: {
  svg: string
  size?: number
  label?: string
  style?: StyleProp<ViewStyle>
}) {
  const { u } = useStage()
  const { width, height, image } = useMemo(() => {
    const a = drawing(svg),
      w = (size ?? a.w) * u
    return { width: w, height: (w * a.h) / a.w, image: bake(svg, w) }
  }, [svg, size, u])
  return (
    <View
      pointerEvents="none"
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      style={[{ width, height }, style]}
    >
      <Image
        accessible={false}
        source={{ uri: image.uri }}
        style={{
          position: 'absolute',
          left: image.x,
          top: image.y,
          width: image.width,
          height: image.height,
        }}
      />
    </View>
  )
}
