import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useCircleFeed, useShareNote } from '../../hooks/queries'
import { clipShare } from '../../lib/circle-feed'
import { newPostId, POST_MAX } from '../../lib/circle-wall'
import { Txt, rubik } from '../quests/parts'
import { Check } from './icons'
import { GreenButton } from './parts'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

/** The verses a note is on, for sharing it. */
export type NotePlace = { book: string; chapter: number; verses: readonly number[] }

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
  place,
  initial,
  onSave,
  onClose,
}: {
  /** "Psalm 23:4", or null while closed. */
  title: string | null
  place: NotePlace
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
          <SaveRow
            text={text}
            place={place}
            label={
              over > 0
                ? `Too long by ${over}`
                : initial && !text.trim()
                  ? 'Delete note'
                  : 'Save note'
            }
            over={over > 0}
            onSave={() => onSave(text)}
          />
        </View>
      </KeyboardStickyView>
    </View>
  )
}

/**
 * Save, and beside it "Share with my circle": off each time, and only for someone with others in their circle. Its own
 * component so the server is asked only while the sheet is open.
 */
function SaveRow({
  text,
  place,
  label,
  over,
  onSave,
}: {
  text: string
  place: NotePlace
  label: string
  over: boolean
  onSave: () => void
}) {
  const u = useDesignScale()
  const feed = useCircleFeed().data
  const send = useShareNote()
  const [share, setShare] = useState(false)
  const can = !!feed && !feed.alone && !!text.trim() && !over
  return (
    <>
      {can && share && text.trim().length > POST_MAX && (
        <Txt size={9.5} weight={600} color={sc.dim}>
          Only the first {POST_MAX} characters are shared.
        </Txt>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {can && (
          <Pressable
            testID="note-share"
            onPress={() => setShare((s) => !s)}
            accessibilityRole="switch"
            accessibilityState={{ checked: share }}
            accessibilityLabel="Share with my circle"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * u, minHeight: 44 }}
          >
            <View
              style={{
                width: 16 * u,
                height: 16 * u,
                borderRadius: 5 * u,
                borderWidth: 1.5 * u,
                borderColor: qc.gold,
                backgroundColor: share ? qc.gold : qc.white,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {share && <Check size={10 * u} />}
            </View>
            <Txt size={10} weight={600} color={qc.text}>
              Share with my circle
            </Txt>
          </Pressable>
        )}
        <View style={{ marginLeft: 'auto' }}>
          <GreenButton
            testID="note-save"
            label={label}
            done={over}
            w={96}
            h={32}
            size={11}
            onPress={() => {
              if (can && share)
                send({
                  id: newPostId(),
                  ...place,
                  verses: [...place.verses],
                  body: clipShare(text),
                })
              onSave()
            }}
          />
        </View>
      </View>
    </>
  )
}
