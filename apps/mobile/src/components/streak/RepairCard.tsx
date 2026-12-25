import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useOpenRepair } from '../../hooks/use-open-repair'
import { askLine, type SharedStreak } from '../../lib/shared-streak'
import { cc } from '../../theme/circle'
import { CardShell, PlateButton } from '../circle/parts'
import { Txt } from '../quests/parts'
import { Crook } from './Crook'

/** The same repair as the full screen, on the Circle tab for as long as the day can be mended. */
export function RepairCard({ s }: { s: SharedStreak }) {
  const u = useDesignScale()
  const open = useOpenRepair(s)
  return (
    <View style={{ marginBottom: 8 * u }}>
      <CardShell testID="repair-card">
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8 * u,
            paddingVertical: 10 * u,
            paddingHorizontal: 12 * u,
          }}
        >
          <Crook size={30 * u} />
          <Txt size={11} weight={700} lineHeight={14} color={cc.title} style={{ flex: 1 }}>
            {askLine(s)}
          </Txt>
          <PlateButton
            label="Repair"
            face={cc.cheer}
            edge={cc.cheerEdge}
            color={cc.cheerText}
            accessibilityLabel="Repair the streak"
            onPress={open}
          />
        </View>
      </CardShell>
    </View>
  )
}
