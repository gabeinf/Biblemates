import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useDesignScale } from '../../hooks/use-design-scale'
import { fireCopy, litCount, type TonightMember } from '../../lib/circle-fire'
import { cc } from '../../theme/circle'
import { Box, EASE_OUT, Rise, Txt } from '../quests/parts'
import { CardShell, FlameIcon } from './parts'

/** One of the six flame pips: unlit is 25% and gray, lit is full and pops in (scale .3 to 1, 450 ms). */
function Pip({ lit }: { lit: boolean }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const s = useSharedValue(1)
  const seen = useSharedValue(lit)
  useEffect(() => {
    if (lit && !seen.value && !reduce) {
      s.value = 0.3
      s.value = withTiming(1, { duration: 450, easing: EASE_OUT })
    }
    seen.value = lit
  }, [lit, reduce, s, seen])
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }))
  return (
    <View
      style={{
        width: 18 * u,
        height: 14 * u,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: lit ? 1 : 0.25,
      }}
    >
      <Animated.View style={anim}>
        <FlameIcon size={15 * u} lit={lit} />
      </Animated.View>
    </View>
  )
}

/** "Tonight’s fire": the flame tile, the title and subtitle, and one pip per member (at most six, three per row). */
export function FireCard({ members }: { members: readonly TonightMember[] }) {
  const u = useDesignScale()
  const { title, subtitle } = fireCopy(members)
  return (
    <Rise
      index={2}
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
    >
      <CardShell testID="fire-card" top={258} height={52} radius={13}>
        <View
          accessible
          accessibilityLabel={`${title}. ${subtitle}`}
          style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
        >
          <Box
            testID="fire-tile"
            x={10}
            y={9}
            w={34}
            h={34}
            style={{
              backgroundColor: cc.flameTile,
              borderRadius: 11 * u,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <FlameIcon size={22 * u} />
          </Box>
          <Box x={54} y={9}>
            <Txt testID="fire-title" size={11.5} weight={700} color={cc.title} numberOfLines={1}>
              {title}
            </Txt>
          </Box>
          <Box x={54} y={26} w={121} h={20}>
            <Txt
              testID="fire-subtitle"
              size={8.5}
              weight={500}
              color={cc.muted}
              lineHeight={10}
              fit
              numberOfLines={2}
            >
              {subtitle}
            </Txt>
          </Box>
        </View>
        <View
          testID="pips"
          accessibilityLabel={`${litCount(members)} of ${members.length} lit`}
          style={{
            position: 'absolute',
            right: 10 * u,
            top: 12 * u,
            width: 58 * u,
            flexDirection: 'row',
            flexWrap: 'wrap',
            columnGap: 2 * u,
            rowGap: 3 * u,
          }}
        >
          {members.map((m) => (
            <Pip key={m.userId} lit={m.lit} />
          ))}
        </View>
      </CardShell>
    </Rise>
  )
}
