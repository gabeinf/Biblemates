import { useEffect, useMemo } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useDerivedValue, useSharedValue } from 'react-native-reanimated'
import { Canvas, createPicture, Picture, Skia } from '@shopify/react-native-skia'
import { drawArt, pose } from '@biblemates/pasture'
import { clip as clipOf, drawing } from '../art'
import { useStage } from '../stage'
import { clock } from '../store'

/**
 * One drawing playing one clip of clips.json, on its own small canvas: at most two canvases on screen at once.
 * `width` and `height` in design px; the drawing fits inside, as in the design. A new clip starts from its beginning.
 */
export function ArtView({
  svg,
  clip,
  width,
  height,
  label,
  style,
}: {
  svg: string
  clip?: string
  width: number
  height?: number
  label?: string
  style?: StyleProp<ViewStyle>
}) {
  const { u } = useStage()
  const from = useSharedValue(0)
  useEffect(() => {
    from.value = clock.value
  }, [clip, from])
  const { art, motion, w, h, edge } = useMemo(() => {
    const a = drawing(svg),
      tall = height ?? (width * a.h) / a.w,
      k = Math.min(width / a.w, tall / a.h)
    // room for ears, smoke and jumps outside the box
    const out = Math.max(
      -a.ink.x,
      -a.ink.y,
      a.ink.x + a.ink.width - a.w,
      a.ink.y + a.ink.height - a.h,
    )
    return {
      art: { ...a, w: width, h: tall },
      motion: clipOf(clip),
      w: width,
      h: tall,
      edge: Math.ceil(out * k + Math.max(width, tall) * 0.15),
    }
  }, [svg, clip, width, height])
  const picture = useDerivedValue(() =>
    createPicture(
      (c) => {
        'worklet'
        c.scale(u, u)
        c.translate(edge, edge)
        drawArt(Skia, c, art, pose(motion, clock.value - from.value))
      },
      { width: (w + 2 * edge) * u, height: (h + 2 * edge) * u },
    ),
  )
  return (
    <View
      pointerEvents="none"
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      style={[{ width: w * u, height: h * u }, style]}
    >
      <Canvas
        style={{
          position: 'absolute',
          left: -edge * u,
          top: -edge * u,
          width: (w + 2 * edge) * u,
          height: (h + 2 * edge) * u,
        }}
      >
        <Picture picture={picture} />
      </Canvas>
    </View>
  )
}
