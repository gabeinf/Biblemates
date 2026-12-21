import { useDesignScale } from '../../hooks/use-design-scale'
import { useMyLook } from '../../lib/look-store'
import type { SheepMood } from '../../lib/rive-contract'
import { Box } from '../quests/parts'
import { LambView } from '../ui/LambView'

/**
 * The player's sheep with a mood, placed in reference px. `size` is the art's height; the Rive sheep keeps idling and
 * blinking between moods, and reduce-motion or a failed load shows the still sheep.
 */
export function Sheep({ x, y, size, mood }: { x: number; y: number; size: number; mood: SheepMood }) {
  const u = useDesignScale()
  const look = useMyLook()
  return (
    <Box testID="sheep" x={x} y={y} w={size} h={size}>
      <LambView view="front" size={size * u} mood={mood} look={look} />
    </Box>
  )
}
