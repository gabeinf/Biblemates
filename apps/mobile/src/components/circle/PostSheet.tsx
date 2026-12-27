import { Alert, TextInput, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { COUNT_FROM, POST_MAX, type Board } from '../../lib/circle-wall'
import { useHold } from '../../lib/moments'
import { cc } from '../../theme/circle'
import { Txt, rubik } from '../quests/parts'
import { BOARDS } from './Wall'
import { Panel } from './Panel'
import { PlateButton } from './parts'

/**
 * Writing a request or a praise.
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
  return (
    <Panel id="post" title={BOARDS[kind].add} visible={visible} onClose={close}>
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
    </Panel>
  )
}
