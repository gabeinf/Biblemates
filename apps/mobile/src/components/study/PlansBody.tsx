import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { PLANS, passageLabel, planSubtitle, type Plan } from '../../lib/plans'
import { activePlanId, todaysReading, weekStrip, type Base } from '../../lib/reading-state'
import type { ReadingStatus } from '../../lib/reading-store'
import { readingPays, useRewards, useRewardState } from '../../lib/rewards'
import { Box, Rise, Slab, Txt } from '../quests/parts'
import { Check, Cover, DoneMark, PlanGlyph } from './icons'
import { GreenButton, Progress, RewardPill } from './parts'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

/** What the Continue card shows. Pure, so the states are tested without rendering. */
export function continueCard(view: Base, now: Date) {
  const t = todaysReading(view, now)
  if (!t) {
    const plan = PLANS[0]
    return {
      kind: 'start' as const,
      plan,
      day: 1,
      label: 'START A PLAN',
      sub: `Day 1 · ${passageLabel(plan.days[0])} · ${plan.minutes} min`,
      count: 0,
    }
  }
  const count = view.plans[t.plan.id]?.completed.length ?? 0
  if (t.doneToday)
    return {
      kind: 'done' as const,
      plan: t.plan,
      day: t.day,
      label: 'DONE TODAY',
      sub: `Day ${t.day} complete. See you tomorrow.`,
      count,
    }
  if (!t.day || !t.passage)
    return {
      kind: 'finished' as const,
      plan: t.plan,
      day: null,
      label: 'FINISHED',
      sub: `All ${t.plan.days.length} days done. Well done.`,
      count,
    }
  return {
    kind: 'continue' as const,
    plan: t.plan,
    day: t.day,
    label: 'CONTINUE',
    sub: `Day ${t.day} · ${passageLabel(t.passage)} · ${t.plan.minutes} min`,
    count,
  }
}

/** The Continue card's place before the plan is known: the card with its cover, no words. After a failed try, a retry. */
function PendingCard({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const u = useDesignScale()
  const line = (w: number, h: number) => (
    <View style={{ width: w * u, height: h * u, borderRadius: h * u, backgroundColor: sc.track }} />
  )
  return (
    <Slab
      testID={failed ? 'plans-failed' : 'plans-waiting'}
      w={275}
      h={92}
      radius={14}
      bg={qc.white}
      edge={qc.cardEdge}
      lift={2}
    >
      <Box x={10} y={10}>
        <Cover width={46 * u} height={60 * u} />
      </Box>
      {failed ? (
        <>
          <Box x={66} y={20}>
            <Txt size={12} weight={700} color={qc.text} accessibilityLiveRegion="polite">
              Something went wrong
            </Txt>
          </Box>
          <Box x={189} y={55}>
            <GreenButton label="Try again" w={76} h={28} onPress={onRetry} />
          </Box>
        </>
      ) : (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Loading your plan"
          style={StyleSheet.absoluteFill}
        >
          <Box x={66} y={23}>
            {line(120, 9)}
          </Box>
          <Box x={66} y={39}>
            {line(90, 7)}
          </Box>
          <Box x={66} y={52}>
            {line(100, 7)}
          </Box>
        </View>
      )}
    </Slab>
  )
}

/** Plans segment: the Continue card, the plan shelf and this week's strip, 10 apart. */
export function PlansBody({
  view,
  status,
  now,
  onRetry,
  onRead,
  onStart,
  onOpenPlan,
  onBrowse,
}: {
  view: Base
  /** Until it is `known`, nothing here says "no plan", "New" or "0". */
  status: ReadingStatus
  now: Date
  onRetry: () => void
  /** Opens the Reader at today's passage of the active plan. */
  onRead: () => void
  /** Starts the suggested plan (no plan is active yet) and reads day 1. */
  onStart: (plan: Plan) => void
  onOpenPlan: (id: string) => void
  onBrowse: () => void
}) {
  const u = useDesignScale()
  const card = continueCard(view, now)
  const { reading } = useRewards()
  const pays = readingPays(useRewardState(), view, now)
  const done = card.kind === 'done' || card.kind === 'finished'
  const total = card.plan.days.length
  const week = weekStrip(view, now)
  const active = activePlanId(view)
  const known = status === 'known'

  return (
    <View style={{ paddingTop: 4 * u, gap: 10 * u }}>
      <Rise index={3} style={{ marginLeft: 12 * u }}>
        {!known ? (
          <PendingCard failed={status === 'failed'} onRetry={onRetry} />
        ) : (
          <Slab
            testID="continue-card"
            w={275}
            h={92}
            radius={14}
            bg={done ? qc.doneBg : qc.white}
            edge={qc.cardEdge}
            lift={2}
          >
            <Box x={10} y={10}>
              <Cover width={46 * u} height={60 * u} />
            </Box>
            <Box x={66} y={9}>
              <Txt
                testID="continue-label"
                size={7.5}
                weight={700}
                color={done ? sc.doneText : sc.indigo}
                style={{ letterSpacing: 7.5 * u * 0.07 }}
              >
                {card.label}
              </Txt>
            </Box>
            <Box x={66} y={20}>
              <Txt size={12} weight={700} color={qc.text}>
                {card.plan.title}
              </Txt>
            </Box>
            <Box x={66} y={36}>
              <Txt testID="continue-sub" size={9} weight={500} color={sc.dim}>
                {card.sub}
              </Txt>
            </Box>
            <Box x={66} y={52}>
              <Progress testID="continue-progress" w={100} h={7} pct={(card.count / total) * 100} />
            </Box>
            <Box x={172} y={49}>
              <Txt testID="continue-count" size={8.5} weight={500} color={qc.pillText}>
                {card.count} / {total}
              </Txt>
            </Box>
            {!done && (
              <>
                {pays && (
                  <Box x={66} y={66}>
                    <RewardPill text={`+${reading.words}`} />
                  </Box>
                )}
                <Box x={209} y={55}>
                  <GreenButton
                    testID="continue-read"
                    label={card.kind === 'start' ? 'Start' : 'Read'}
                    w={56}
                    h={28}
                    onPress={() => (card.kind === 'start' ? onStart(card.plan) : onRead())}
                  />
                </Box>
              </>
            )}
            {done && (
              <Box x={233} y={50} accessibilityLabel="Done">
                <DoneMark size={30 * u} />
              </Box>
            )}
          </Slab>
        )}
      </Rise>

      <Rise
        testID="plans-heading"
        index={4}
        style={{
          minHeight: 18 * u,
          marginHorizontal: 14 * u,
          marginBottom: -10 * u, // the shelf follows without the gap
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        <Txt size={11.5} weight={700} color={sc.heading}>
          Your plans
        </Txt>
        <Pressable
          onPress={onBrowse}
          accessibilityRole="button"
          accessibilityLabel="Browse all plans"
          hitSlop={8 * u}
        >
          <Txt size={9.5} weight={700} color={sc.link}>
            Browse all
          </Txt>
        </Pressable>
      </Rise>

      <Rise index={5} style={{ height: 122 * u }}>
        <ScrollView
          testID="plans-list"
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={150 * u}
          decelerationRate="fast"
          contentContainerStyle={{
            paddingLeft: 14 * u,
            paddingRight: 14 * u,
            paddingBottom: 4 * u,
            gap: 8 * u,
          }}
        >
          {PLANS.map((plan) => {
            const p = view.plans[plan.id]
            const on = active === plan.id
            return (
              <Pressable
                key={plan.id}
                testID={`plan-${plan.id}`}
                onPress={() => onOpenPlan(plan.id)}
                accessibilityRole="button"
                accessibilityLabel={plan.title}
              >
                <Slab w={142} h={116} radius={14} bg={qc.white} edge={qc.cardEdge} lift={2}>
                  <View
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: 0,
                      height: 50 * u,
                      borderTopLeftRadius: 14 * u,
                      borderTopRightRadius: 14 * u,
                      backgroundColor: sc.plans[plan.id].band,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Slab
                      w={34}
                      h={34}
                      radius={11}
                      bg={sc.plans[plan.id].tile}
                      edge={sc.edge14}
                      lift={2}
                    >
                      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                        <PlanGlyph kind={plan.icon} size={22 * u} />
                      </View>
                    </Slab>
                  </View>
                  <Box x={10} y={57} w={124}>
                    <Txt size={10.5} weight={700} color={qc.text} lineHeight={12}>
                      {plan.title}
                    </Txt>
                  </Box>
                  <Box x={10} y={83}>
                    <Txt size={8.5} weight={500} color={sc.muted}>
                      {on
                        ? `${p?.completed.length ?? 0} of ${plan.days.length} days`
                        : planSubtitle(plan)}
                    </Txt>
                  </Box>
                  {known && (on || !p) && (
                    <Box
                      y={7}
                      style={{
                        left: undefined,
                        right: 7 * u,
                        borderRadius: 99,
                        backgroundColor: on ? sc.green : qc.red,
                        paddingHorizontal: 6 * u,
                        paddingVertical: 1 * u,
                      }}
                    >
                      <Txt size={7.5} weight={700} color={qc.white}>
                        {on ? 'Active' : 'New'}
                      </Txt>
                    </Box>
                  )}
                  {on && (
                    <Box x={10} y={101}>
                      <Progress
                        w={122}
                        h={6}
                        pct={((p?.completed.length ?? 0) / plan.days.length) * 100}
                      />
                    </Box>
                  )}
                </Slab>
              </Pressable>
            )
          })}
        </ScrollView>
      </Rise>

      <Rise index={6} style={{ marginLeft: 12 * u }}>
        <Slab
          testID="week-card"
          w={275}
          h={68}
          radius={14}
          bg={qc.white}
          edge={qc.cardEdge}
          lift={2}
        >
          <Box x={12} y={9}>
            <Txt size={11.5} weight={700} color={qc.text}>
              This week
            </Txt>
          </Box>
          <Box x={163} y={10} w={100} style={{ alignItems: 'flex-end' }}>
            <Txt testID="week-count" size={8.5} weight={600} color={sc.muted}>
              {known ? `${week.done} of 7 days` : ' '}
            </Txt>
          </Box>
          <Box
            x={12}
            y={28}
            w={251}
            style={{ flexDirection: 'row', justifyContent: 'space-between' }}
          >
            {week.days.map((d, i) => (
              <View
                key={i}
                accessible
                accessibilityLabel={`${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]}${!known ? '' : d.state === 'done' ? ', read' : d.state === 'today' ? ', today' : d.state === 'future' ? ', ahead' : ', missed'}`}
                style={{ width: 30 * u, alignItems: 'center', gap: 2 * u }}
              >
                <View
                  style={{
                    width: 22 * u,
                    height: 22 * u,
                    borderRadius: 11 * u,
                    backgroundColor:
                      d.state === 'done' ? sc.green : d.state === 'today' ? qc.white : sc.track,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {d.state === 'today' && (
                    <View
                      style={{
                        position: 'absolute',
                        left: -2.5 * u,
                        top: -2.5 * u,
                        width: 27 * u,
                        height: 27 * u,
                        borderRadius: 13.5 * u,
                        borderWidth: 2.5 * u,
                        borderColor: qc.gold,
                      }}
                    />
                  )}
                  {d.state === 'done' && <Check size={11 * u} />}
                </View>
                <Txt size={7.5} weight={700} color={sc.day}>
                  {d.label}
                </Txt>
              </View>
            ))}
          </Box>
        </Slab>
      </Rise>
    </View>
  )
}
