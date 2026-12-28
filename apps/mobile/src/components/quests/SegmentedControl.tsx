import { Pressable, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { Box, Txt } from './parts'
import { qc } from '../../theme/quests'

export const SEGMENTS = ['Daily', 'Weekly', 'Season'] as const
export type Segment = 0 | 1 | 2

/** Daily / Weekly / Season. The red dot on Season: something can be collected there. Study reuses it for Plans | Bible and the testament toggle. */
export function SegmentedControl({
  value,
  onChange,
  seasonDot = false,
  names = SEGMENTS,
  colors = { off: qc.segText, on: qc.segTextOn },
  track = qc.segTrack,
  y = 172,
  h = 30,
  size = 11,
  rise = 2,
  id = 'seg',
}: {
  value: number
  onChange: (s: Segment) => void
  seasonDot?: boolean
  names?: readonly string[]
  colors?: { off: string; on: string }
  track?: string
  y?: number
  h?: number
  size?: number
  rise?: number
  /** testID of the bar; segments are `${id}-0`, `${id}-1`... */
  id?: string
}) {
  const u = useDesignScale()
  return (
    <Box
      testID={id}
      accessibilityRole="tablist"
      x={12}
      y={y}
      w={275}
      h={h}
      rise={rise}
      style={{
        borderRadius: 99,
        backgroundColor: track,
        padding: 3 * u,
        flexDirection: 'row',
        gap: 3 * u,
      }}
    >
      {names.map((name, i) => {
        const on = value === i
        const dot = i === 2 && seasonDot
        return (
          <View key={name} style={{ flex: 1 }}>
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: on ? 2 * u : 0,
                bottom: on ? -2 * u : 0,
                borderRadius: 99,
                backgroundColor: on ? qc.segEdge : 'transparent',
              }}
            />
            <Pressable
              testID={`${id}-${i}`}
              onPress={() => onChange(i as Segment)}
              accessibilityRole="tab"
              accessibilityLabel={dot ? `${name}, something to collect` : name}
              accessibilityState={{ selected: on }}
              style={{
                flex: 1,
                borderRadius: 99,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? qc.white : 'transparent',
              }}
            >
              <Txt size={size} weight={600} color={on ? colors.on : colors.off}>
                {name}
              </Txt>
              {dot && (
                <View
                  testID="season-dot"
                  style={{
                    position: 'absolute',
                    right: 8 * u,
                    top: 3 * u,
                    width: 6 * u,
                    height: 6 * u,
                    borderRadius: 3 * u,
                    backgroundColor: qc.red,
                  }}
                />
              )}
            </Pressable>
          </View>
        )
      })}
    </Box>
  )
}
