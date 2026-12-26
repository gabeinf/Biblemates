import { useRef } from 'react'
import { Alert, Modal, Pressable, TextInput, View } from 'react-native'
import { KeyboardStickyView } from 'react-native-keyboard-controller'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { COUNT_FROM, POST_MAX, type Board } from '../../lib/circle-wall'
import { useHold } from '../../lib/moments'
import { cc } from '../../theme/circle'
import { sc } from '../../theme/study'
import { Txt, rubik } from '../quests/parts'
import { BOARDS } from './Wall'
import { PlateButton } from './parts'

/**
 * Writing a request or a praise. Keyboard rules (CLAUDE.md): the panel rides the keyboard in a KeyboardStickyView and
 * is short enough that the field is never hidden. It is a Modal so it covers the tab bar and Android back reaches it.
 */
export function PostSheet({
  kind,
  text,
  error,
  visible,
  alone,
  onChange,
  onSend,
  onClose,
}: {
  kind: Board
  text: string
  /** Why the last send failed; the words are still here. */
  error?: string
  visible: boolean
  alone: boolean
  onChange: (text: string) => void
  onSend: () => void
  onClose: () => void
}) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const reduce = useReducedMotion()
  useHold(true) // written half: nothing may cover it
  const dirty = !!text.trim()
  const send = alone ? 'Put it on the wall' : 'Share with your circle'
  const close = () => {
    if (!dirty) return onClose()
    Alert.alert('Throw this away?', undefined, [
      { text: 'Keep writing', style: 'cancel' },
      { text: 'Throw away', style: 'destructive', onPress: onClose },
    ])
  }
  // swipe the panel's title down to close
  const from = useRef(0)
  return (
    <Modal
      testID="post-modal"
      visible={visible}
      transparent
      animationType={reduce ? 'none' : 'fade'}
      onRequestClose={close}
      statusBarTranslucent
    >
      <Pressable
        style={{ flex: 1, backgroundColor: sc.scrim }}
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="Close"
      />
      <KeyboardStickyView
        offset={{ closed: 0, opened: insets.bottom }}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
      >
        <View
          testID="post-sheet"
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
            testID="post-handle"
            onTouchStart={(e) => (from.current = e.nativeEvent.pageY)}
            onTouchEnd={(e) => {
              if (e.nativeEvent.pageY - from.current > 40) close()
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
              {BOARDS[kind].add}
            </Txt>
          </View>
          <TextInput
            testID="post-input"
            value={text}
            onChangeText={onChange}
            multiline
            autoFocus
            maxLength={POST_MAX}
            accessibilityLabel={BOARDS[kind].add}
            style={{
              minHeight: 70 * u,
              maxHeight: 110 * u,
              borderRadius: 12 * u,
              backgroundColor: cc.white,
              padding: 12 * u,
              fontFamily: rubik[500],
              fontSize: Math.max(16, 12 * u),
              color: cc.body,
              textAlignVertical: 'top',
            }}
          />
          {error && (
            <Txt size={10} weight={600} color={cc.tag} accessibilityRole="alert">
              {error}
            </Txt>
          )}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: 3 * u,
            }}
          >
            <Txt testID="post-count" size={10} weight={600} color={cc.muted}>
              {text.length >= COUNT_FROM ? `${text.length}/${POST_MAX}` : ' '}
            </Txt>
            <PlateButton
              testID="post-send"
              label={send}
              face={dirty ? cc.pray : cc.prayDone}
              edge={dirty ? cc.prayEdge : cc.prayDoneEdge}
              color={dirty ? cc.white : cc.prayDoneText}
              disabled={!dirty}
              accessibilityLabel={send}
              onPress={onSend}
            />
          </View>
        </View>
      </KeyboardStickyView>
    </Modal>
  )
}
