import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useContent } from '../../hooks/use-quest-state'
import { dailyFor, type DailyQuest } from '../../lib/content'
import {
  crateStatus,
  cratesOf,
  doneCount,
  harvestMessage,
  questTotal,
  type CircleQuest,
  type CrateStatus,
  type DailyQuestId,
  type QuestState,
} from '../../lib/quests'
import { barFill } from '../../lib/bar-fill'
import { useRewards } from '../../lib/rewards'
import { SESSION_FOR_QUEST, stepCount, type SessionId } from '../../lib/session-scripts'
import { questBar, resumeLabel, type Progress } from '../../lib/session-state'
import { SEED_MIN_HEIGHT, SeedIcon } from '../ui/SeedIcon'
import { Arrow, Basket, CheckBadge, Crate, Flame } from './icons'
import { Box, EASE_IN_OUT, EASE_OUT, QuestGlyph, Rise, Slab, Txt } from './parts'
import { qc } from '../../theme/quests'

export type DailyHandlers = {
  /** A quest card was tapped: opens its guided session (or, when done, cheers). */
  onOpenQuest: (id: DailyQuestId) => void
  onOpenCircle: () => void
}

/** Resume points by session id: a quest card shows "Step 2 of 3" and a partly filled bar for one. */
export type Resume = Partial<Record<SessionId, Progress>>

/** Daily tab: the day's four quest cards, and the wide Circle card while someone there asks for prayer, 6 apart. */
export function DailyBody({
  state,
  resume,
  onOpenQuest,
  onOpenCircle,
}: { state: QuestState; resume: Resume } & DailyHandlers) {
  const u = useDesignScale()
  const daily = dailyFor(useContent(), state.day)
  // Late content can change the order. Keep each visible tap target in its slot until the day changes.
  const [slots] = useState(() => daily.quests.map((quest) => quest.id))
  const quests = slots.map((id) => daily.quests.find((quest) => quest.id === id)!)
  return (
    <View style={{ marginHorizontal: 12 * u, gap: 6 * u }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 3 * u, rowGap: 6 * u }}>
        {quests.map((q, i) => (
          <QuestCard
            key={q.id}
            index={i}
            quest={q}
            kind={q.id === 'answer-question' ? daily.kind : null}
            done={state.done.includes(q.id)}
            part={resume[SESSION_FOR_QUEST[q.id]]}
            onOpen={() => onOpenQuest(q.id)}
          />
        ))}
      </View>
      {state.circle && (
        <CircleCard
          quest={state.circle}
          done={state.done.includes('circle-prayed')}
          part={resume[SESSION_FOR_QUEST['circle-prayed']]}
          onOpenQuest={() => onOpenQuest('circle-prayed')}
          onOpen={onOpenCircle}
        />
      )}
    </View>
  )
}

/** Short enough that the last crate, centered on its end, stays inside the card. */
const HERO_BAR_W = 189

/** Today's Harvest with its crates: stays still above the Daily quests. */
export function Harvest({
  state,
  onClaim,
  note,
}: {
  state: QuestState
  onClaim: (tier: number) => void
  /** Said for a moment in place of the usual line: what a crate held. */
  note?: string | null
}) {
  const u = useDesignScale()
  const n = doneCount(state)
  const total = questTotal(state)
  const reduce = useReducedMotion()
  const fill = useSharedValue(n / total)
  useEffect(() => {
    const to = n / total
    fill.value = reduce ? to : withTiming(to, { duration: 600, easing: EASE_OUT })
  }, [n, total, reduce, fill])
  const fillStyle = useAnimatedStyle(() => barFill(fill.value, 8 * u))

  return (
    <Rise
      testID="hero"
      index={0}
      style={{
        marginTop: 4 * u,
        marginBottom: 6 * u, // a strip of panel under the white card, so rows never run into it
        marginHorizontal: 12 * u,
        // Room for the packet under each crate, which does not shrink with `u`. Also before rewards are known: nothing moves.
        height: 66 * u + SEED_MIN_HEIGHT,
        borderRadius: 13 * u,
        backgroundColor: qc.white,
      }}
    >
      <Box x={9} y={12} testID="hero-basket">
        <Basket u={u} />
      </Box>
      <Box x={72} y={8}>
        <Txt size={11.5} weight={700} color={qc.text} numberOfLines={1} testID="hero-title">
          Today’s Harvest
        </Txt>
      </Box>
      <Box x={72} y={24}>
        <Txt
          size={9}
          weight={500}
          color={qc.message}
          numberOfLines={1}
          fit
          testID="hero-message"
          accessibilityLiveRegion="polite"
        >
          {note ?? harvestMessage(state)}
        </Txt>
      </Box>
      <Box
        testID="hero-bar"
        x={72}
        y={57}
        w={HERO_BAR_W}
        h={8}
        style={{ borderRadius: 9 * u, backgroundColor: qc.heroTrack, overflow: 'hidden' }}
      >
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Today’s harvest"
          accessibilityValue={{ min: 0, max: total, now: n }}
          style={{ flex: 1 }}
        >
          <Animated.View testID="hero-fill" style={[{ overflow: 'hidden' }, fillStyle]}>
            <LinearGradient
              colors={[qc.green, qc.gold]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1 }}
            />
          </Animated.View>
        </View>
      </Box>
      {cratesOf(state).map((c) => (
        <CrateButton
          key={c.tier}
          tier={c.tier}
          fraction={c.fraction}
          status={crateStatus(state, c.tier)}
          onPress={() => onClaim(c.tier)}
        />
      ))}
    </Rise>
  )
}

const STATUS_WORD: Record<CrateStatus, string> = {
  locked: 'locked',
  ready: 'ready to open',
  claimed: 'opened',
}

function CrateButton({
  tier,
  fraction,
  status,
  onPress,
}: {
  tier: number
  fraction: number
  status: CrateStatus
  onPress: () => void
}) {
  const u = useDesignScale()
  const reward = useRewards()?.crate
  const reduce = useReducedMotion()
  const pulse = useSharedValue(1)
  const ready = status === 'ready'
  useEffect(() => {
    pulse.value = 1
    if (ready && !reduce)
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.12, { duration: 600, easing: EASE_IN_OUT }),
          withTiming(1, { duration: 600, easing: EASE_IN_OUT }),
        ),
        -1,
      )
  }, [ready, reduce, pulse])
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }))
  const left = 72 + HERO_BAR_W * fraction - 13 // centered where the fill ends when it opens
  const bg = status === 'locked' ? qc.button : status === 'ready' ? qc.crateReady : qc.doneBg
  return (
    <Box
      testID={`crate-${tier}`}
      x={left}
      y={36}
      w={26}
      h={26}
      style={{ opacity: status === 'locked' ? 0.55 : 1 }}
    >
      <Animated.View style={[{ width: 26 * u, height: 26 * u }, anim]}>
        {ready && (
          <View
            testID={`crate-${tier}-ring`}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: -2 * u,
              top: -2 * u,
              width: 30 * u,
              height: 30 * u,
              borderRadius: 11 * u,
              borderWidth: 2 * u,
              borderColor: qc.gold,
            }}
          />
        )}
        <Pressable
          testID={`crate-${tier}-face`}
          onPress={onPress}
          disabled={!ready}
          hitSlop={9 * u}
          accessibilityRole="button"
          accessibilityLabel={`Crate ${tier + 1}, ${reward ? `${reward.words}, ` : ''}${STATUS_WORD[status]}`}
          accessibilityState={{ disabled: !ready }}
          style={{
            width: 26 * u,
            height: 26 * u,
            borderRadius: 9 * u,
            backgroundColor: bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Crate u={u} />
        </Pressable>
      </Animated.View>
      {reward && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 27 * u,
            left: -7 * u,
            width: 40 * u,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1.5 * u,
          }}
        >
          <SeedIcon size={9 * u} />
          <Txt
            size={7.5}
            weight={700}
            color={qc.muted}
            numberOfLines={1}
            testID={`crate-${tier}-label`}
          >
            {`+${reward.n}`}
          </Txt>
        </View>
      )}
    </Box>
  )
}

function QuestCard({
  index,
  quest,
  kind,
  done,
  part,
  onOpen,
}: {
  index: number
  quest: DailyQuest
  /** What kind of lesson it is today. */
  kind: string | null
  done: boolean
  part?: Progress
  onOpen: () => void
}) {
  const u = useDesignScale()
  const reward = useRewards()?.quest
  const bar = questBar(done, part, stepCount(SESSION_FOR_QUEST[quest.id]))
  return (
    <Rise testID={`card-${quest.id}`} index={index + 3}>
      <Slab
        w={136}
        h={100}
        radius={14}
        bg={done ? qc.doneBg : qc.white}
        edge={qc.cardEdge}
        lift={2}
      >
        <Pressable
          testID={`card-${quest.id}-open`}
          onPress={onOpen}
          accessible={false}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          accessible
          accessibilityLabel={`${kind ? `${kind}: ` : ''}${quest.title}, ${reward ? `${reward.words}, ` : ''}${done ? 'done' : part ? bar.text : 'not done'}`}
          style={{ flex: 1 }}
        >
          <Box
            testID={`card-${quest.id}-tile`}
            x={10}
            y={10}
            w={32}
            h={32}
            style={{
              borderRadius: 11 * u,
              backgroundColor: done ? undefined : quest.tile,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {done ? <CheckBadge size={42 * u} /> : <QuestGlyph icon={quest.icon} />}
          </Box>
          {!!kind && (
            <Box x={48} y={19} style={{ right: 34 * u }}>
              <Txt
                testID={`card-${quest.id}-kind`}
                size={9.5}
                weight={700}
                color={done ? qc.doneText : qc.text}
                numberOfLines={1}
                fit
              >
                {kind}
              </Txt>
            </Box>
          )}
          {reward && (
            <Box
              style={{
                right: 9 * u,
                top: 14 * u,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 2 * u,
              }}
            >
              <Txt size={10} weight={600} color={qc.reward} testID={`card-${quest.id}-reward`}>
                {reward.n}
              </Txt>
              <SeedIcon size={13 * u} />
            </Box>
          )}
          <Box x={10} y={48} h={26} style={{ right: 8 * u }}>
            <Txt
              testID={`card-${quest.id}-title`}
              size={11}
              weight={600}
              color={done ? qc.doneText : qc.text}
              lineHeight={13}
              numberOfLines={2}
              fit
              style={{ textDecorationLine: done ? 'line-through' : 'none' }}
            >
              {quest.title}
            </Txt>
          </Box>
        </View>
        <Box
          testID={`card-${quest.id}-pill`}
          x={10}
          y={75}
          w={78}
          h={14}
          style={{
            borderRadius: 9 * u,
            backgroundColor: qc.track,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            testID={`card-${quest.id}-fill`}
            pointerEvents="none"
            style={[
              { position: 'absolute', left: 0, top: 0, backgroundColor: qc.doneBg },
              barFill(bar.fill, 14 * u),
            ]}
          />
          <Txt
            size={8.5}
            weight={500}
            color={done ? qc.doneText : qc.pillText}
            testID={`card-${quest.id}-bar`}
          >
            {bar.text}
          </Txt>
        </Box>
        {!done && (
          <Box style={{ right: 8 * u, bottom: 7 * u }}>
            <Slab
              testID={`card-${quest.id}-button`}
              w={34}
              h={26}
              radius={10}
              bg={qc.button}
              edge={qc.buttonEdge}
              lift={3}
              onPress={onOpen}
              label={`${part ? 'Resume' : 'Start'} quest: ${quest.title}`}
            >
              <Arrow size={19 * u} />
            </Slab>
          </Box>
        )}
      </Slab>
    </Rise>
  )
}

function CircleCard({
  quest,
  done,
  part,
  onOpenQuest,
  onOpen,
}: {
  quest: CircleQuest
  done: boolean
  part?: Progress
  /** The card opens the prayer session; the "Circle" button goes to the Circle tab. */
  onOpenQuest: () => void
  onOpen: () => void
}) {
  const u = useDesignScale()
  const reward = useRewards()?.quest
  const title = `Pray for ${quest.who}`
  const sub = part && !done ? resumeLabel(part, stepCount('qc')) : quest.line
  return (
    <Rise testID="card-circle" index={8}>
      <Slab
        w={275}
        h={52}
        radius={14}
        bg={done ? qc.doneBg : qc.circleBg}
        edge={qc.cardEdge}
        lift={2}
      >
        <Pressable
          testID="card-circle-open"
          onPress={onOpenQuest}
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${sub}, ${reward ? `${reward.words}, ` : ''}${done ? 'done' : 'not done'}`}
          accessibilityHint={done ? undefined : 'Opens the prayer session'}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={{ flex: 1 }}>
          <Box
            testID="card-circle-tile"
            x={10}
            y={10}
            w={32}
            h={32}
            style={{
              borderRadius: 11 * u,
              backgroundColor: qc.gold,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Flame size={22 * u} />
          </Box>
          <Box x={52} y={9} style={{ right: 64 * u }}>
            <Txt
              testID="card-circle-title"
              size={11}
              weight={600}
              color={done ? qc.doneText : qc.text}
              lineHeight={13}
              numberOfLines={1}
              fit
              style={{ textDecorationLine: done ? 'line-through' : 'none' }}
            >
              {title}
            </Txt>
          </Box>
          <Box x={52} style={{ right: 64 * u, bottom: 9 * u }}>
            <Txt
              size={8.5}
              weight={500}
              color={qc.muted}
              numberOfLines={1}
              testID="card-circle-subtitle"
            >
              {sub}
            </Txt>
          </Box>
        </View>
        {!done && (
          <Box style={{ right: 9 * u, top: 12 * u }}>
            <Slab
              w={44}
              h={28}
              radius={10}
              bg={qc.button}
              edge={qc.buttonEdge}
              lift={3}
              onPress={onOpen}
              label="Open Circle"
              testID="card-circle-button"
            >
              <Txt size={10} weight={600} color={qc.buttonText} numberOfLines={1} fit>
                Circle
              </Txt>
            </Slab>
          </Box>
        )}
      </Slab>
    </Rise>
  )
}
