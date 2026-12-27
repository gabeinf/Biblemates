import { useState } from 'react'
import { Alert, TextInput, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { errorText } from '../../lib/time-limit'
import { cc } from '../../theme/circle'
import { rubik } from '../quests/parts'
import { Panel } from './Panel'
import { GREEN, PlateButton, QUIET } from './parts'

/** One name to change: the circle's, or your own. If it cannot be saved it says so, and the words are still here. */
export function NameSheet({
  title,
  value,
  maxLength,
  onSave,
  onClose,
}: {
  title: string
  value: string
  maxLength: number
  onSave: (name: string) => Promise<unknown>
  onClose: () => void
}) {
  const u = useDesignScale()
  const [name, setName] = useState(value)
  const [saving, setSaving] = useState(false)
  const ready = !saving && !!name.trim() && name.trim() !== value
  const save = async () => {
    if (!ready) return
    setSaving(true)
    try {
      await onSave(name.trim())
      onClose()
    } catch (e) {
      Alert.alert('Could not save', errorText(e as Error))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Panel id="name" title={title} visible onClose={onClose}>
      <TextInput
        value={name}
        onChangeText={setName}
        maxLength={maxLength}
        autoFocus
        autoCapitalize="words"
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={save}
        accessibilityLabel={title}
        style={{
          borderRadius: 12 * u,
          backgroundColor: cc.white,
          padding: 12 * u,
          fontFamily: rubik[500],
          fontSize: Math.max(16, 12 * u),
          color: cc.body,
        }}
      />
      <View style={{ alignItems: 'flex-end', paddingBottom: 3 * u }}>
        <PlateButton {...(ready ? GREEN : QUIET)} label="Save" disabled={!ready} onPress={save} />
      </View>
    </Panel>
  )
}
