import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import type { SheepMood } from '../../lib/rive-contract'
import { LambView } from '../ui/LambView'
import { SheepHead } from '../circle/parts'
import { Box, OutlinedTitle, Slab, Txt } from '../quests/parts'
import { StatChip } from './parts'
import { StudyScene } from './icons'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

/** Sky scene, the streak and seed chips, the sheep avatar, the outlined title, the subtitle and the main sheep (reference y 0..190). */
export function StudyHeader({
  mood,
  streak,
  seeds,
  onProfile,
}: {
  mood: SheepMood
  streak: number
  seeds: number
  onProfile: () => void
}) {
  const u = useDesignScale()
  return (
    <>
      <Box x={0} y={0}>
        <StudyScene width={299 * u} height={190 * u} />
      </Box>
      {/* The panel: the pale blue sheet over the bottom of the sky. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 160 * u,
          bottom: 0,
          borderTopLeftRadius: 16 * u,
          borderTopRightRadius: 16 * u,
          backgroundColor: sc.panel,
        }}
      />
      <Box testID="chips" x={16} y={20} rise={0} style={{ flexDirection: 'row', gap: 6 * u }}>
        <StatChip testID="chip-streak" icon="flame" value={streak} label={`${streak} day streak`} />
        <StatChip testID="chip-seeds" icon="seed" value={seeds} label={`${seeds} seeds`} />
      </Box>
      <Box x={255} y={14} rise={0}>
        <Slab
          testID="open-profile"
          w={30}
          h={30}
          radius={15}
          bg={qc.white}
          edge={sc.edge26}
          lift={2}
          onPress={onProfile}
          label="Open your profile"
        >
          <SheepHead size={23 * u} />
        </Slab>
      </Box>
      <Box x={16} y={50} rise={1}>
        <OutlinedTitle size={27}>STUDY</OutlinedTitle>
      </Box>
      <Box x={16} y={92} rise={1}>
        <Txt
          testID="subtitle"
          size={10}
          weight={600}
          color={qc.white}
          style={{
            textShadowColor: qc.subShadow,
            textShadowOffset: { width: 0, height: 1 * u },
            textShadowRadius: 2 * u,
          }}
        >
          Open the Word. Walk a plan.
        </Txt>
      </Box>
      <Box testID="sheep-main" x={176} y={58} w={112} h={106}>
        <LambView view="front" size={112 * u} mood={mood} />
      </Box>
    </>
  )
}
