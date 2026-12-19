import { StyleSheet, View } from 'react-native'
import { AppText } from '../../components/ui'
import { space, useTheme } from '../../theme'

/** STUB. TODO(quests): the season popup ("View Event"). Replace with the real event screen when it is designed. */
export default function SeasonEvent() {
  const theme = useTheme()
  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <AppText variant="body" color="textSecondary">
        The season event is coming soon.
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg },
})
