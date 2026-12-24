import { Text, View } from 'react-native'
import { rubik, stageColors as sc } from '../../theme/pasture/stage'
import { useStage } from './stage'
import { useUi } from './store'

/** Everything that floats over the world. So far only the message line; the rest is card 6. */
export function Hud() {
  const { u, top } = useStage()
  const line = useUi((s) => s.line)
  if (!line) return null
  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: 14 * u,
        right: 14 * u,
        top: (114 + top) * u,
        paddingVertical: 8 * u,
        paddingHorizontal: 12 * u,
        borderRadius: 13 * u,
        backgroundColor: sc.white,
        boxShadow: `0 ${3 * u}px 0 ${sc.lineEdge}`,
      }}
    >
      <Text
        style={{
          fontFamily: rubik[600],
          fontSize: 10.5 * u,
          lineHeight: 14 * u,
          textAlign: 'center',
          color: sc.line,
        }}
      >
        {line.text}
      </Text>
    </View>
  )
}
