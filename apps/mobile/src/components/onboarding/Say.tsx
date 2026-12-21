import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { ss } from '../../theme/session'
import { Txt } from '../quests/parts'
import { Plate, Pop } from '../session/parts'

/**
 * The sheep's speech bubble. `tail` says where it points: `left` at a sheep beside it, `down` at one below it. A new
 * `line` pops in, like the guided sessions' bubble. It takes the width its parent gives it.
 */
export function Say({
  line,
  tail = 'left',
  center,
  size = 11,
  lineHeight = 14,
}: {
  line: string
  tail?: 'left' | 'down'
  center?: boolean
  size?: number
  lineHeight?: number
}) {
  const u = useDesignScale()
  const t = 12 * u
  return (
    <View style={{ alignSelf: 'stretch', marginBottom: tail === 'down' ? 6 * u : 0 }}>
      <Pop token={line}>
        <Plate radius={16} lift={2}>
          <View
            style={{
              paddingVertical: 9 * u,
              paddingHorizontal: 12 * u,
              minHeight: 36 * u,
              justifyContent: 'center',
            }}
          >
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
            {
              position: 'absolute',
              width: t,
              height: t,
              backgroundColor: ss.white,
              borderRadius: 2 * u,
              transform: [{ rotate: '45deg' }],
            },
            tail === 'left'
              ? { left: -t / 2 + u, top: 20 * u }
              : { bottom: -t / 2 + u, alignSelf: 'center', left: '50%', marginLeft: -t / 2 },
          ]}
        />
      </Pop>
    </View>
  )
}

/** The sheep with its bubble beside it: the top of the lesson screens and the circle steps. */
export function SheepSays({ sheep, children }: { sheep: ReactNode; children: ReactNode }) {
  const u = useDesignScale()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u }}>
      {sheep}
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  )
}
