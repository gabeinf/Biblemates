import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { useDesignScale } from '../../hooks/use-design-scale'
import { GOAL_SEEDS, goalsLeftCopy, type Goal } from '../../lib/today-goals'
import { tc } from '../../theme/today'
import { Slab, Txt } from '../quests/parts'
import { Almond, Book, Pray } from '../quests/icons'
import { CalendarIcon, Check, Heart, Sliders } from './icons'

/** Goals header (reference left 19, top 387): calendar, "n goals left for today!" and the sliders icon. */
export function GoalsHeader({ total, done, onSettings }: { total: number; done: number; onSettings?: () => void }) {
  const u = useDesignScale()
  const sliders = <Sliders size={17 * u} />
  return (
    <View testID="goals-header" style={{ width: 261 * u, flexDirection: 'row', alignItems: 'center', gap: 8 * u }}>
      <CalendarIcon size={16 * u} />
      <Txt size={11.5} weight={600} color={tc.white} numberOfLines={1} fit style={{ flexShrink: 1 }} testID="goals-left" accessibilityLiveRegion="polite">
        {goalsLeftCopy(total, done)}
      </Txt>
      <View style={{ marginLeft: 'auto' }}>
        {onSettings ? (
          <Pressable onPress={onSettings} hitSlop={10 * u} accessibilityRole="button" accessibilityLabel="Goal settings">
            {sliders}
          </Pressable>
        ) : (
          // shortcut: there is no goal-settings screen yet, so the icon is inert; wire it when one exists.
          <View accessible accessibilityLabel="Goal settings, not available yet" accessibilityState={{ disabled: true }}>
            {sliders}
          </View>
        )}
      </View>
    </View>
  )
}

const GlyphFor = ({ icon, u }: { icon: Goal['icon']; u: number }) =>
  icon === 'book' ? <Book size={26 * u} /> : icon === 'pray' ? <Pray size={27 * u} /> : <Heart size={26 * u} />

/** One goal card (reference 275 x 50): colored edge tab, icon tile, title and time tag, reward and the check button. */
export function GoalCard({ goal, done, onPress }: { goal: Goal; done: boolean; onPress: () => void }) {
  const u = useDesignScale()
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
      accessibilityRole="checkbox"
      accessibilityLabel={`${goal.title}, ${goal.tag}, ${GOAL_SEEDS} seeds`}
      accessibilityHint={done ? undefined : 'Marks this goal done'}
      accessibilityState={{ checked: done }}
      aria-checked={done}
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
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 14 * u, paddingRight: 10 * u }}>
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
              <Txt size={11.5} weight={600} lineHeight={13} color={tc.title} numberOfLines={1} fit style={strike}>
                {goal.title}
              </Txt>
              <Txt size={8.5} weight={500} lineHeight={10} color={tc.tag} numberOfLines={1} fit style={[{ marginTop: 2 * u }, strike]}>
                {goal.tag}
              </Txt>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 * u, marginRight: 7 * u }}>
              <Txt size={10} weight={400} color={tc.reward}>
                {GOAL_SEEDS}
              </Txt>
              <Almond size={13 * u} />
            </View>
            <Slab
              w={34}
              h={30}
              radius={10}
              bg={done ? tc.check : tc.button}
              edge={done ? tc.checkEdge : tc.buttonEdge}
              lift={3}
            >
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Check size={19 * u} color={done ? tc.white : tc.check} />
              </View>
            </Slab>
          </View>
        </Slab>
      </Animated.View>
    </Pressable>
  )
}
