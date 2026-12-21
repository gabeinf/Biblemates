import { Pressable, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { sc } from '../../theme/study'
import { ss } from '../../theme/session'
import { Txt } from '../quests/parts'
import { Pips, WEB_NO_SELECT } from '../session/parts'

/** The lesson's own header: × (back out to the sneak peek) and three pips, `n` of 3. */
export function LessonHeader({ n, onClose }: { n: 1 | 2 | 3; onClose: () => void }) {
  const u = useDesignScale()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10 * u,
        paddingHorizontal: 12 * u,
        paddingTop: 8,
      }}
    >
      <Pressable
        testID="close"
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Leave the lesson"
        hitSlop={7 * u}
        style={{
          width: 30 * u,
          height: 30 * u,
          borderRadius: 30 * u,
          backgroundColor: ss.white,
          alignItems: 'center',
          justifyContent: 'center',
          ...WEB_NO_SELECT,
        }}
      >
        <Txt size={15} weight={700} color={ss.close}>
          ×
        </Txt>
      </Pressable>
      <View style={{ flex: 1, paddingRight: 8 * u }}>
        <Pips i={n - 1} total={3} color={sc.green} />
      </View>
    </View>
  )
}
