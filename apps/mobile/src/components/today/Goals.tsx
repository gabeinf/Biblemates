import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useRewards } from '../../lib/rewards'
import { goalsLeftCopy, type Goal } from '../../lib/today-goals'
import { resumeLabel, type Progress } from '../../lib/session-state'
import { tc } from '../../theme/today'
import { Slab, Txt } from '../quests/parts'
import { SeedIcon } from '../ui/SeedIcon'
import { Book, Pray } from '../quests/icons'
import { CalendarIcon, Check, Heart, Sliders } from './icons'

/** Goals header (reference left 19, top 387): calendar, "n goals left for today!" and the sliders icon. */
export function GoalsHeader({
  total,
  done,
  onSettings,
}: {
  /** Undefined: not known yet, so the line keeps its place without a number. */
  total: number | undefined
  done: number
  onSettings?: () => void
}) {
  const u = useDesignScale()
  const sliders = <Sliders size={17 * u} />
  return (
    <View
      testID="goals-header"
      style={{ width: 261 * u, flexDirection: 'row', alignItems: 'center', gap: 8 * u }}
    >
      <CalendarIcon size={16 * u} />
      <Txt
        size={11.5}
        weight={600}
        color={tc.white}
        numberOfLines={1}
        fit
        style={{ flexShrink: 1 }}
        testID="goals-left"
        accessibilityLiveRegion="polite"
      >
        {total === undefined ? ' ' : goalsLeftCopy(total, done)}
      </Txt>
      <View style={{ marginLeft: 'auto' }}>
        {onSettings ? (
          <Pressable
            onPress={onSettings}
            hitSlop={10 * u}
            accessibilityRole="button"
            accessibilityLabel="Goal settings"
          >
            {sliders}
          </Pressable>
        ) : (
          // shortcut: there is no goal-settings screen yet, so the icon is inert; wire it when one exists.
          <View
            accessible
            accessibilityLabel="Goal settings, not available yet"
            accessibilityState={{ disabled: true }}
          >
            {sliders}
          </View>
        )}
      </View>
    </View>
  )
}

/** The place of the reading goal while the day's reading is not known: a goal card without words. */
export function GoalPlace() {
  const u = useDesignScale()
  return (
    <View
      testID="goal-waiting"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading today’s reading"
    >
      <Slab w={275} h={50} radius={14} bg={tc.goalCard} edge={tc.goalEdge} lift={2}>
        {[
          [14, 9, 32, 32, 11],
          [57, 14, 110, 9, 9],
          [57, 29, 70, 7, 7],
          [231, 10, 34, 30, 10],
        ].map(([x, y, w, h, r]) => (
          <View
            key={x + y}
            style={{
              position: 'absolute',
              left: x * u,
              top: y * u,
              width: w * u,
              height: h * u,
              borderRadius: r * u,
              backgroundColor: tc.tile,
            }}
          />
        ))}
      </Slab>
    </View>
  )
}

const GlyphFor = ({ icon, u }: { icon: Goal['icon']; u: number }) =>
  icon === 'book' ? (
    <Book size={26 * u} />
  ) : icon === 'pray' ? (
    <Pray size={27 * u} />
  ) : (
    <Heart size={26 * u} />
  )

/**
 * One goal card (reference 275 x 50): colored edge tab, icon tile, title and time tag, reward and the check button.
 * Tapping opens the goal's guided session. `part` is its Resume point (amber "Resume · step 2 of 3" and a ringed check);
 * a done goal is checked and dimmed, and a tap on it only makes the sheep happy.
 */
export function GoalCard({
  goal,
  done,
  part,
  steps,
  onPress,
}: {
  goal: Goal
  done: boolean
  part?: Progress
  steps: number
  onPress: () => void
}) {
  const u = useDesignScale()
  const reward = useRewards()?.goal
  const reduce = useReducedMotion()
  const o = useSharedValue(done ? 0.7 : 1)
  useEffect(() => {
    o.value = reduce ? (done ? 0.7 : 1) : withTiming(done ? 0.7 : 1, { duration: 300 })
  }, [done, reduce, o])
  const fade = useAnimatedStyle(() => ({ opacity: o.value }))
  const strike = done ? ({ textDecorationLine: 'line-through' } as const) : undefined
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${goal.title}, ${part && !done ? resumeLabel(part, steps) : goal.tag}, ${reward ? `${reward.words}, ` : ''}${done ? 'done' : 'not done'}`}
      accessibilityHint={
        done
          ? undefined
          : part
            ? 'Opens the session where you left off'
            : 'Opens the guided session'
      }
      testID={`goal-${goal.key}`}
    >
      <Animated.View style={fade}>
        <Slab w={275} h={50} radius={14} bg={tc.goalCard} edge={tc.goalEdge} lift={2}>
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: 10 * u,
              bottom: 10 * u,
              width: 4 * u,
              borderTopRightRadius: 4 * u,
              borderBottomRightRadius: 4 * u,
              backgroundColor: goal.edge,
            }}
          />
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              paddingLeft: 14 * u,
              paddingRight: 10 * u,
            }}
          >
            <View
              style={{
                width: 32 * u,
                height: 32 * u,
                borderRadius: 11 * u,
                backgroundColor: tc.tile,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <GlyphFor icon={goal.icon} u={u} />
            </View>
            <View style={{ flex: 1, paddingLeft: 11 * u, paddingRight: 6 * u }}>
              <Txt
                size={11.5}
                weight={600}
                lineHeight={13}
                color={tc.title}
                numberOfLines={1}
                fit
                style={strike}
              >
                {goal.title}
              </Txt>
              <Txt
                testID={`goal-${goal.key}-tag`}
                size={8.5}
                weight={part && !done ? 600 : 500}
                lineHeight={10}
                color={part && !done ? tc.resume : tc.tag}
                numberOfLines={1}
                fit
                style={[{ marginTop: 2 * u }, strike]}
              >
                {part && !done ? resumeLabel(part, steps) : goal.tag}
              </Txt>
            </View>
            {reward && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 2 * u,
                  marginRight: 7 * u,
                }}
              >
                <Txt size={10} weight={400} color={tc.reward}>
                  {reward.n}
                </Txt>
                <SeedIcon size={13 * u} />
              </View>
            )}
            <Slab
              testID={`goal-${goal.key}-check`}
              w={34}
              h={30}
              radius={10}
              bg={done ? tc.check : part ? tc.resumeBtn : tc.button}
              edge={done ? tc.checkEdge : part ? tc.resumeEdge : tc.buttonEdge}
              lift={3}
            >
              <View
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 10 * u,
                  borderWidth: part && !done ? 2 * u : 0,
                  borderColor: tc.resumeRing,
                }}
              >
                <Check size={19 * u} color={done ? tc.white : part ? tc.resumeRing : tc.check} />
              </View>
            </Slab>
          </View>
        </Slab>
      </Animated.View>
    </Pressable>
  )
}
