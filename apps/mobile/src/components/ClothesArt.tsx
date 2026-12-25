import { View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import type { WearKind } from '../lib/closet'
import { ACCESSORY_SVG } from '../lib/sheep-accessory-art'
import { WOOLS, sheepColors } from '../theme/sheep'

/** The part of the sheep's 200 box each kind is drawn in; the party hat reaches above it. */
const VIEWBOX = { hat: '30 -18 140 126', glasses: '46 76 108 60', neck: '36 100 128 96' } as const

/** One color of wool, face or backdrop. */
export const Dot = ({ hex, size = 40 }: { hex: string; size?: number }) => (
  <View
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      borderWidth: size / 10,
      borderColor: sheepColors.dotLine,
      backgroundColor: hex,
    }}
  />
)

/** A drawing of one thing to wear. */
export const clothesSvg = (kind: Exclude<WearKind, 'wool'>, id: string, w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${VIEWBOX[kind]}">${ACCESSORY_SVG[kind][id]}</svg>`

/** One thing to wear, or with `shape` only its outline filled with that color. */
export function ClothesArt({
  kind,
  id,
  width,
  height,
  shape,
}: {
  kind: WearKind
  id: string
  width: number
  height: number
  shape?: string
}) {
  if (kind === 'wool') return <Dot hex={WOOLS.find((w) => w.id === id)!.hex} size={height} />
  const svg = clothesSvg(kind, id, width, height)
  return (
    <SvgXml
      xml={shape ? svg.replace(/(fill|stroke)="#[^"]*"/g, `$1="${shape}"`) : svg}
      width={width}
      height={height}
    />
  )
}
