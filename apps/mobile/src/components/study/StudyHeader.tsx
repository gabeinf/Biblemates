import { useDesignScale } from '../../hooks/use-design-scale'
import { useMyLook } from '../../lib/look-store'
import { seedWords, useRewardState } from '../../lib/rewards'
import type { SheepMood } from '../../lib/rive-contract'
import { LambView } from '../ui/LambView'
import { SheepPfp } from '../SheepPfp'
import { Box, OutlinedTitle, Slab, Txt, blank } from '../quests/parts'
import { StatChip } from './parts'
import { StudyScene } from './icons'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

/** Sky scene, the streak and seed chips, your pfp, the outlined title and the subtitle (reference y 0..190). */
export function StudyHeader({
  streak,
  seeds,
  onProfile,
}: {
  /** Undefined: not known yet, so the chip keeps the room. */
  streak: number | undefined
  seeds: number | undefined
  onProfile: () => void
}) {
  const u = useDesignScale()
  const look = useMyLook()
  const { on } = useRewardState()
  return (
    <>
      <Box x={0} y={0}>
        <StudyScene width={299 * u} height={190 * u} />
      </Box>
      <Box testID="chips" x={16} y={20} rise={0} style={{ flexDirection: 'row', gap: 6 * u }}>
        <StatChip
          testID="chip-streak"
          icon="flame"
          value={streak ?? blank(1)}
          label={streak === undefined ? 'Streak' : `${streak} day streak`}
        />
        <StatChip
          testID="chip-seeds"
          icon="seed"
          value={seeds ?? blank(3)}
          label={
            seeds === undefined ? 'Seeds' : `${seedWords(on, seeds)}${on ? ' in the bag' : ''}`
          }
        />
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
          <SheepPfp look={look} size={26 * u} />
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
    </>
  )
}

/** The header's sheep (always plain Woolly). Its feet stand on the panel's edge, so it is drawn over the panel. */
export function StudySheep({ mood }: { mood: SheepMood }) {
  const u = useDesignScale()
  return (
    <Box testID="sheep-main" x={176} y={58} w={112} h={106} pointerEvents="box-none">
      <LambView view="front" look="default" size={112 * u} mood={mood} />
    </Box>
  )
}
