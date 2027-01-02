import { useEffect, useState } from 'react'
import { Alert, BackHandler, Pressable, View } from 'react-native'
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useJournal } from '../../hooks/use-journal'
import type { Entry } from '../../lib/journal'
import { dropDraft, getDraft, newEntryId, saveEntry, setDraft } from '../../lib/journal-store'
import { dayKey } from '../../lib/quests'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'
import { Txt } from '../quests/parts'
import { GreenButton } from '../study/parts'
import { AnswerField } from './AnswerField'
import { dayName, KIND_NAMES, refText } from './parts'

const FOOT = 56

/**
 * One entry, read whole and edited, or a new one (`entry` null). A field and a button at the bottom, so it follows the
 * keyboard-aware rules (CLAUDE.md): the button rides the keyboard and the text scrolls clear of both.
 */
export function EntryPage({
  entry,
  onClose,
  onDelete,
}: {
  entry: Entry | null
  onClose: () => void
  onDelete: (e: Entry) => void
}) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  // A new entry is a draft at every letter, so it survives the app closing.
  const draftKey = `${dayKey(new Date())}:new:0:0`
  const { drafts } = useJournal()
  const [edit, setEdit] = useState<string | null>(entry ? null : (getDraft(draftKey)?.text ?? ''))
  const text = entry ? edit : (drafts[draftKey]?.text ?? '')
  const ready = !!text?.trim() && text.trim() !== entry?.body

  const close = () => {
    if (!entry || edit === null || edit === entry.body) return onClose()
    Alert.alert('Discard your changes?', undefined, [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => setEdit(null) },
    ])
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => sub.remove()
  })

  const save = () => {
    if (!ready) return
    const body = text!.trim()
    if (entry) {
      saveEntry({ ...entry, body })
      setEdit(null)
      return
    }
    saveEntry({
      id: getDraft(draftKey)?.id ?? newEntryId(),
      day: dayKey(new Date()),
      kind: 'journal',
      question: '',
      body,
      ref: null,
      createdAt: Date.now(),
    })
    dropDraft(draftKey)
    onClose()
  }

  return (
    <View
      testID="entry-page"
      accessibilityViewIsModal
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        zIndex: 20,
        backgroundColor: sc.cream,
        paddingTop: insets.top,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16 * u,
        }}
      >
        <Txt size={14} weight={700} color={qc.text} accessibilityRole="header">
          {entry ? KIND_NAMES[entry.kind] : 'New entry'}
        </Txt>
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{ minWidth: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' }}
        >
          <Txt size={22} weight={500} color={sc.dim}>
            ×
          </Txt>
        </Pressable>
      </View>
      <KeyboardAwareScrollView
        bottomOffset={FOOT + 16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16 * u, gap: 10 * u }}
      >
        {entry && (
          <Txt size={9.5} weight={600} color={sc.dim}>
            {dayName(entry.day)}
            {entry.ref ? ` · ${refText(entry.ref)}` : ''}
          </Txt>
        )}
        {!!entry?.question && (
          <Txt size={13} weight={700} color={qc.text} lineHeight={18}>
            {entry.question}
          </Txt>
        )}
        {text === null ? (
          <Txt testID="entry-body" size={12} weight={400} color={sc.verse} lineHeight={19}>
            {entry!.body}
          </Txt>
        ) : (
          <AnswerField
            testID="entry-input"
            value={text}
            onChange={(t) => (entry ? setEdit(t) : setDraft(draftKey, t))}
            label={entry?.question || 'Your entry'}
            placeholder="What is on your heart?"
            lines={6}
          />
        )}
        <Txt size={9} weight={600} color={sc.dim}>
          Only you can read this.
        </Txt>
      </KeyboardAwareScrollView>
      <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: FOOT,
            paddingHorizontal: 16 * u,
            paddingBottom: insets.bottom,
            backgroundColor: sc.cream,
          }}
        >
          {entry ? (
            <Pressable
              onPress={() => onDelete(entry)}
              accessibilityRole="button"
              accessibilityLabel="Delete entry"
              style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}
            >
              <Txt size={11} weight={700} color={sc.dim}>
                Delete
              </Txt>
            </Pressable>
          ) : (
            <View />
          )}
          <GreenButton
            testID="entry-save"
            label={text === null ? 'Edit' : 'Save'}
            done={text !== null && !ready}
            w={110}
            h={34}
            size={11}
            onPress={() => (text === null ? setEdit(entry!.body) : save())}
          />
        </View>
      </KeyboardStickyView>
    </View>
  )
}
