import { View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { PA } from '@biblemates/pasture'

/** Under this height a packet is under 18 pt wide and its crop can't be read. */
export const SEED_MIN_HEIGHT = 22

/** A packet from the farm, `size` tall or a little more: mixed seeds, or one crop's. The only drawing of a seed reward in the app. */
export function SeedIcon({ size = 24, crop = 'mixed' }: { size?: number; crop?: string }) {
  // The packet is 40 x 48; its web-only attributes are not SVG props.
  const xml = PA.packet(crop, (Math.max(size, SEED_MIN_HEIGHT) * 5) / 6).replace(
    / class="pa"| aria-hidden="true"/g,
    '',
  )
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={crop === 'mixed' ? 'Seed' : PA.C[crop].name}
    >
      <SvgXml xml={xml} />
    </View>
  )
}
