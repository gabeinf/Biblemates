import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { now as clockNow } from '../../lib/clock'
import type { SheepMood } from '../../lib/rive-contract'
import { msUntilMidnight, timeLeftLabel } from '../../lib/quests'
import { LambView } from '../ui/LambView'
import { Clock, NightSky } from './icons'
import { Box, Txt } from './parts'
import { OutlinedTitle } from '../ui/OutlinedTitle'
import { qc } from '../../theme/quests'

/** Night sky, the two sheep, the countdown chip with its note, the outlined title and the subtitle (reference y 0..190). */
export function QuestsHeader({
  mood,
  subtitle,
  note,
}: {
  mood: SheepMood
  subtitle: string
  /** Under the chip: when the daily quests are other ones. */
  note?: string
}) {
  const u = useDesignScale()
  const { top } = useSafeAreaInsets()
  const [now, setNow] = useState(clockNow)
  useEffect(() => {
    const t = setInterval(() => setNow(clockNow()), 30_000)
    return () => clearInterval(t)
  }, [])
  const left = timeLeftLabel(msUntilMidnight(now))

  return (
    <>
      {/* up to the top edge of the screen, behind the status bar */}
      <Box x={0} y={-top / u}>
        <NightSky u={u} above={top / u} />
      </Box>
      <Box testID="sheep-friend" x={96} y={100} w={84} h={82}>
        <LambView view="front" look="default" size={84 * u} mood="happy" />
      </Box>
      <Box testID="sheep-main" x={176} y={70} w={112} h={110}>
        <LambView view="front" look="default" size={112 * u} mood={mood} />
      </Box>
      <Box testID="chip" x={16} y={20} rise={0}>
        <View
          accessible
          accessibilityLabel={`Daily quests reset in ${left.replace(' left', '')}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5 * u,
            backgroundColor: qc.chip,
            borderRadius: 99,
            paddingVertical: 3 * u,
            paddingHorizontal: 10 * u,
          }}
        >
          <Clock size={12 * u} />
          <Txt size={10} weight={700} color={qc.white} numberOfLines={1} testID="chip-text">
            {left}
          </Txt>
        </View>
      </Box>
      {note && (
        <Box x={26} y={40} rise={0}>
          <Txt testID="chip-note" size={8.5} weight={500} color={qc.white} numberOfLines={1}>
            {note}
          </Txt>
        </Box>
      )}
      <Box testID="title" x={16} y={50} rise={1}>
        <OutlinedTitle size={27}>QUESTS</OutlinedTitle>
      </Box>
      <Box x={16} y={92} rise={2}>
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
          {subtitle}
        </Txt>
      </Box>
    </>
  )
}
