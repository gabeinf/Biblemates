import { View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { PA } from '@biblemates/pasture'

/** Below this height the full packet's seven seeds blur, so it draws three bigger ones. */
const SMALL = 20

/** The farm's mixed seeds packet, `size` tall. The only drawing of a seed reward in the app. */
export function SeedIcon({ size = 24 }: { size?: number }) {
  // The packet is 40 x 48; its web-only attributes are not SVG props.
  const xml = PA.packet('mixed', (size * 5) / 6, size < SMALL).replace(
    / class="pa"| aria-hidden="true"/g,
    '',
  )
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Seed">
      <SvgXml xml={xml} />
    </View>
  )
}
