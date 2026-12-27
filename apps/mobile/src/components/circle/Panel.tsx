import { useRef, type ReactNode } from 'react'
import { Modal, Pressable, View } from 'react-native'
import { KeyboardStickyView } from 'react-native-keyboard-controller'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { cc } from '../../theme/circle'
import { sc } from '../../theme/study'
import { Txt } from '../quests/parts'

/**
 * A panel from the bottom, over everything. Keyboard rules (CLAUDE.md): it rides the keyboard in a KeyboardStickyView and is short
 * enough that a field in it is never hidden. It is a Modal so it covers the tab bar and Android back reaches it. `onClose`: outside
 * it, a swipe down on its title, or back.
 */
export function Panel({
  id,
  title,
  visible,
  onClose,
  children,
}: {
  /** Of its test ids: `<id>-modal`, `<id>-sheet`, `<id>-handle`. */
  id: string
  title: string
  visible: boolean
  onClose: () => void
  children: ReactNode
}) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const reduce = useReducedMotion()
  const from = useRef(0)
  return (
    <Modal
      testID={`${id}-modal`}
      visible={visible}
      transparent
      animationType={reduce ? 'none' : 'fade'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable
        style={{ flex: 1, backgroundColor: sc.scrim }}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
      />
      <KeyboardStickyView
        offset={{ closed: 0, opened: insets.bottom }}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
      >
        <View
          testID={`${id}-sheet`}
          accessibilityViewIsModal
          style={{
            backgroundColor: cc.panel,
            borderTopLeftRadius: 18 * u,
            borderTopRightRadius: 18 * u,
            paddingHorizontal: 16 * u,
            paddingTop: 8 * u,
            paddingBottom: Math.max(insets.bottom, 12 * u),
            gap: 10 * u,
          }}
        >
          <View
            testID={`${id}-handle`}
            onTouchStart={(e) => (from.current = e.nativeEvent.pageY)}
            onTouchEnd={(e) => {
              if (e.nativeEvent.pageY - from.current > 40) onClose()
            }}
            style={{ gap: 8 * u }}
          >
            <View
              style={{
                alignSelf: 'center',
                width: 34 * u,
                height: 4 * u,
                borderRadius: 9,
                backgroundColor: cc.ringAsleep,
              }}
            />
            <Txt size={13} weight={700} color={cc.title} accessibilityRole="header">
              {title}
            </Txt>
          </View>
          {children}
        </View>
      </KeyboardStickyView>
    </Modal>
  )
}
