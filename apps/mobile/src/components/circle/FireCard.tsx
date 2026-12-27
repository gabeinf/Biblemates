import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useDesignScale } from '../../hooks/use-design-scale'
import { fireWords, type CircleNow } from '../../lib/circle-people'
import { cc } from '../../theme/circle'
import { Box, EASE_OUT, Rise, Txt } from '../quests/parts'
import { CardShell, FlameIcon, PlateButton } from './parts'

/** One flame pip: unlit is 25% and gray, lit is full and pops in (scale .3 to 1, 450 ms). `w`: its share of the row. */
function Pip({ lit, w }: { lit: boolean; w: number }) {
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
        width: w * u,
        height: 14 * u,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: lit ? 1 : 0.25,
      }}
    >
      <Animated.View style={anim}>
        <FlameIcon size={Math.min(15, w) * u} lit={lit} />
      </Animated.View>
    </View>
  )
}

/** The pips stand in one row; an old circle over six gets narrower ones. */
const PIPS = 90
/** The words start here; the button has a width of its own, so that larger text shrinks into both and neither covers the other. */
const WORDS = 54
const INVITE = 100
const EDGE = 9
const CARD = 275

/**
 * "Tonight’s fire": the flame tile, the title and subtitle, and one pip for each person the day waits for. Alone there is nothing
 * to count: with nobody else in the circle, `onInvite` is the way on. A tap on the flame opens the streak.
 */
export function FireCard({
  now,
  onInvite,
  onStreak,
}: {
  now: CircleNow
  onInvite: () => void
  onStreak: () => void
}) {
  const u = useDesignScale()
  const { title, subtitle, invite } = fireWords(now)
  const counted = now.seats.filter((s) => s.state === 'in' || s.state === 'open')
  return (
    <Rise index={2}>
      <CardShell testID="fire-card" height={52} radius={13}>
        <View
          accessible
          accessibilityLabel={subtitle ? `${title.replace(/\.$/, '')}. ${subtitle}` : title}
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
          <View
            style={{
              position: 'absolute',
              left: WORDS * u,
              top: 0,
              bottom: 0,
              width: (invite ? CARD - WORDS - INVITE - EDGE - 6 : now.alone ? 208 : 116) * u,
              justifyContent: 'center',
              gap: 2 * u,
            }}
          >
            <Txt testID="fire-title" size={11.5} weight={700} color={cc.title} numberOfLines={1} fit>
              {title}
            </Txt>
            {!!subtitle && (
              <Txt
                testID="fire-subtitle"
                size={8.5}
                weight={500}
                color={cc.muted}
                lineHeight={10}
                fit
                numberOfLines={1}
              >
                {subtitle}
              </Txt>
            )}
          </View>
        </View>
        <Pressable
          testID="fire-streak"
          onPress={onStreak}
          accessibilityRole="button"
          accessibilityLabel="Streak"
          style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: WORDS * u }}
        />
        {invite && (
          <PlateButton
            testID="invite"
            style={{ position: 'absolute', right: EDGE * u, top: 11 * u, width: INVITE * u }}
            fit
            label="Invite a friend"
            face={cc.pray}
            edge={cc.prayEdge}
            color={cc.white}
            accessibilityLabel="Invite a friend"
            onPress={onInvite}
          />
        )}
        {!now.alone && (
          <View
            testID="pips"
            accessibilityLabel={`${now.in} of ${now.of} lit`}
            style={{
              position: 'absolute',
              right: 10 * u,
              top: 0,
              bottom: 0,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            {counted.map((s) => (
              <Pip key={s.id} lit={s.state === 'in'} w={PIPS / Math.max(6, counted.length)} />
            ))}
          </View>
        )}
      </CardShell>
    </Rise>
  )
}
