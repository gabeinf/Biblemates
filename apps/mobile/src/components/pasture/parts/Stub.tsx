import { StyleSheet, Text, View } from 'react-native'
import { rubik, stageColors as sc } from '../../../theme/pasture/stage'
import { useStage } from '../stage'
import { BigButton } from './BigButton'
import { OutlinedTitle } from './OutlinedTitle'

/** What an empty slot shows until its card fills it. Delete this file with the last stub. */
export function Stub({ name, onClose }: { name: string; onClose: () => void }) {
  const { u } = useStage()
  return (
    <View style={[StyleSheet.absoluteFill, styles.back]} testID={`slot-${name}`}>
      <OutlinedTitle size={28}>{name.toUpperCase()}</OutlinedTitle>
      <Text style={[styles.text, { fontSize: 12 * u, marginVertical: 14 * u }]}>
        We are still building this part.
      </Text>
      <BigButton label="Go on" onPress={onClose} style={{ width: 170 * u }} />
    </View>
  )
}
const styles = StyleSheet.create({
  back: { alignItems: 'center', justifyContent: 'center', backgroundColor: sc.grass },
  text: { fontFamily: rubik[600], color: sc.title },
})
