import type { ReactNode } from 'react'
import { Pressable, Text, type StyleProp, type ViewStyle } from 'react-native'
import { rubik, stageColors as sc } from '../../../theme/pasture/stage'
import { useStage } from '../stage'

/** The wide green button (`.big1`): it sinks when pressed. `alt` is the blue one. An `icon` sits before the words. */
export function BigButton({
  label,
  spoken,
  icon,
  onPress,
  disabled,
  alt,
  style,
}: {
  label: string
  /** What a screen reader says, when the words alone are not enough. */
  spoken?: string
  icon?: ReactNode
  onPress: () => void
  disabled?: boolean
  alt?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const { u } = useStage()
  const [face, edge] = disabled
    ? [sc.buttonOff, sc.buttonOffEdge]
    : alt
      ? [sc.buttonAlt, sc.buttonAltEdge]
      : [sc.button, sc.buttonEdge]
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        {
          minHeight: 46 * u,
          borderRadius: 14 * u,
          paddingHorizontal: 12 * u,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6 * u,
          backgroundColor: face,
          boxShadow: `0 ${(pressed ? 1 : 4) * u}px 0 ${edge}`,
          transform: [{ translateY: pressed ? 3 * u : 0 }],
        },
        style,
      ]}
    >
      {icon}
      <Text
        maxFontSizeMultiplier={1.2}
        style={{ fontFamily: rubik[700], fontSize: 14 * u, color: sc.white }}
      >
        {label}
      </Text>
    </Pressable>
  )
}
