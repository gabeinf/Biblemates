import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useMyLook } from '../../lib/look-store'
import type { SheepMood } from '../../lib/rive-contract'
import { LambView } from '../ui/LambView'

/**
 * The player's sheep with a mood. `size` is the art's height in reference px; the Rive sheep keeps idling and
 * blinking between moods, and reduce-motion or a failed load shows the still sheep. The sheep is not tappable here:
 * the .riv's own tap listener would hop, and the onboarding sheep only plays the moods its screen sets.
 */
export function Sheep({ size, mood }: { size: number; mood: SheepMood }) {
  const u = useDesignScale()
  const look = useMyLook()
  return (
    <View testID="sheep" pointerEvents="none" style={{ width: size * u, height: size * u }}>
      <LambView view="front" size={size * u} mood={mood} look={look} />
    </View>
  )
}
