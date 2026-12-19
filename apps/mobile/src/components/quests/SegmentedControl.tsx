import { Pressable, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { Box, Txt } from './parts'
import { qc } from '../../theme/quests'

export const SEGMENTS = ['Daily', 'Weekly', 'Season'] as const
export type Segment = 0 | 1 | 2

/** Daily / Weekly / Season. The red dot on Season stays until the user has opened it. */
export function SegmentedControl({
  value,
  onChange,
  seasonDot,
}: {
  value: Segment
  onChange: (s: Segment) => void
  seasonDot: boolean
}) {
  const u = useDesignScale()
  return (
    <Box
      testID="seg"
      accessibilityRole="tablist"
      x={12}
      y={172}
      w={275}
      h={30}
      rise={2}
      style={{
        borderRadius: 99,
        backgroundColor: qc.segTrack,
        padding: 3 * u,
        flexDirection: 'row',
        gap: 3 * u,
      }}
    >
      {SEGMENTS.map((name, i) => {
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
              testID={`seg-${i}`}
              onPress={() => onChange(i as Segment)}
              accessibilityRole="tab"
              accessibilityLabel={dot ? `${name}, new` : name}
              accessibilityState={{ selected: on }}
              style={{
                flex: 1,
                borderRadius: 99,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? qc.white : 'transparent',
              }}
            >
              <Txt size={11} weight={600} color={on ? qc.segTextOn : qc.segText}>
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
