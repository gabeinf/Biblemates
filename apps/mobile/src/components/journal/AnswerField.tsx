import { Platform, TextInput, type TextStyle } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { WRITE_MAX } from '../../lib/session-scripts'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'
import { rubik } from '../quests/parts'

/** The one field for the player's own words: it grows with them. Its screen keeps it above the keyboard. */
export function AnswerField({
  value,
  onChange,
  label,
  placeholder = 'In your own words',
  testID,
  lines = 3,
  onFocus,
}: {
  value: string
  onChange: (text: string) => void
  /** What the screen reader calls it: the question. */
  label: string
  placeholder?: string
  testID?: string
  /** How many lines it starts at. */
  lines?: number
  onFocus?: () => void
}) {
  const u = useDesignScale()
  return (
    <TextInput
      testID={testID}
      value={value}
      onChangeText={onChange}
      onFocus={onFocus}
      multiline
      scrollEnabled={false}
      maxLength={WRITE_MAX}
      placeholder={placeholder}
      placeholderTextColor={sc.muted}
      accessibilityLabel={label}
      style={[
        {
          minHeight: (lines * 18 + 16) * u,
          borderRadius: 12 * u,
          borderWidth: 1.5 * u,
          borderColor: qc.cardEdge,
          backgroundColor: qc.white,
          padding: 10 * u,
          fontFamily: rubik[400],
          fontSize: Math.max(16, 12 * u), // under 16, a phone's browser zooms in
          color: sc.verse,
          textAlignVertical: 'top',
        },
        // a browser's text area does not grow by itself
        Platform.OS === 'web' && ({ fieldSizing: 'content' } as TextStyle),
      ]}
    />
  )
}
