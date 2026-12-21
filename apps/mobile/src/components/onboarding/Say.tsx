import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { ss } from '../../theme/session'
import { Box, Txt } from '../quests/parts'
import { Plate, Pop } from '../session/parts'

/**
 * The sheep's speech bubble (reference px). `tail` says where it points: `left` at a sheep beside it, `down` at one
 * below it. A new `line` pops in, like the guided sessions' bubble.
 */
export function Say({
  line,
  x,
  y,
  w,
  h,
  tail = 'left',
  center,
  size = 11,
  lineHeight = 14,
}: {
  line: string
  x: number
  y: number
  w: number
  /** With a height, the bubble sits on its bottom edge, so a longer line grows upward and never over the sheep. */
  h?: number
  tail?: 'left' | 'down'
  center?: boolean
  size?: number
  lineHeight?: number
}) {
  const u = useDesignScale()
  const t = 12 * u
  return (
    <Box x={x} y={y} w={w} h={h} style={h ? { justifyContent: 'flex-end' } : undefined}>
      <Pop token={line}>
        <Plate radius={16} lift={2}>
          <View style={{ paddingVertical: 9 * u, paddingHorizontal: 12 * u, minHeight: 36 * u, justifyContent: 'center' }}>
            <Txt
              testID="sheep-say"
              size={size}
              weight={600}
              lineHeight={lineHeight}
              color={ss.say}
              style={center ? { textAlign: 'center' } : undefined}
              accessibilityLiveRegion="polite"
              accessibilityLabel={`Sheep says: ${line}`}
            >
              {line}
            </Txt>
          </View>
        </Plate>
        <View
          pointerEvents="none"
          style={[
            { position: 'absolute', width: t, height: t, backgroundColor: ss.white, borderRadius: 2 * u, transform: [{ rotate: '45deg' }] },
            tail === 'left' ? { left: -t / 2 + u, top: 20 * u } : { bottom: -t / 2 + u, left: (w * u) / 2 - t / 2 },
          ]}
        />
      </Pop>
    </Box>
  )
}
