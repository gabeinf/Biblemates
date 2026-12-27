import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { Txt, rubik } from '../quests/parts'
import { GreenButton } from './parts'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

/** What the server takes. */
const LONGEST = 2000

/**
 * The verse note sheet. It has a text field and a button at the bottom, so it follows the keyboard-aware layout rules
 * (CLAUDE.md): it is an overlay inside the screen, not a Modal, and its panel rides the keyboard in a KeyboardStickyView,
 * dropping the bottom safe-area inset while the keyboard is open. The panel is short, so the field is never hidden.
 * The screen gives it a `key` per verse, so the text starts from that verse's saved note.
 */
export function NoteSheet({
  title,
  initial,
  onSave,
  onClose,
}: {
  /** "Psalm 23:4", or null while closed. */
  title: string | null
  initial: string
  onSave: (text: string) => void
  onClose: () => void
}) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const [text, setText] = useState(initial)
  if (!title) return null
  const over = text.trim().length - LONGEST // the notes of several verses together may be longer than one can be
  return (
    <View
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20 }}
      testID="note-sheet"
    >
      <Pressable
        style={{ flex: 1, backgroundColor: sc.scrim }}
        onPress={onClose}
        accessibilityLabel="Close note"
      />
      <KeyboardStickyView
        offset={{ closed: 0, opened: insets.bottom }}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
      >
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: sc.sheet,
            borderTopLeftRadius: 18 * u,
            borderTopRightRadius: 18 * u,
            paddingHorizontal: 16 * u,
            paddingTop: 16 * u,
            paddingBottom: Math.max(insets.bottom, 12 * u),
            gap: 10 * u,
          }}
        >
          <Txt size={13} weight={700} color={qc.text}>
            Note · {title}
          </Txt>
          <TextInput
            testID="note-input"
            value={text}
            onChangeText={setText}
            multiline
            autoFocus
            maxLength={Math.max(LONGEST, initial.length)}
            placeholder="What stands out to you?"
            placeholderTextColor={sc.muted}
            accessibilityLabel="Note"
            style={{
              minHeight: 84 * u,
              maxHeight: 160 * u,
              borderRadius: 12 * u,
              backgroundColor: qc.white,
              padding: 12 * u,
              fontFamily: rubik[400],
              fontSize: 12 * u,
              color: sc.verse,
              textAlignVertical: 'top',
            }}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <GreenButton
              testID="note-save"
              label={
                over > 0
                  ? `Too long by ${over}`
                  : initial && !text.trim()
                    ? 'Delete note'
                    : 'Save note'
              }
              done={over > 0}
              w={96}
              h={32}
              size={11}
              onPress={() => onSave(text)}
            />
          </View>
        </View>
      </KeyboardStickyView>
    </View>
  )
}
