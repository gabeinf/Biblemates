import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { BackHandler, Platform, Pressable, View, useWindowDimensions } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useLeave } from '../../hooks/use-leave'
import {
  useMembers,
  useMyCircle,
  usePrayerRequests,
  useSharedStreak,
  useCircleStudy,
  useStreak,
} from '../../hooks/queries'
import { useAuthContext } from '../../hooks/use-auth-context'
import { useQuestState } from '../../hooks/use-quest-state'
import { useSessionState } from '../../hooks/use-session-state'
import { useTodayState } from '../../hooks/use-today-state'
import { goalsFor } from '../../lib/today-goals'
import { dayKey, doneCount, questTotal } from '../../lib/quests'
import { track } from '../../lib/analytics'
import { feedback } from '../../lib/session-feedback'
import { getSessionState, leaveSession } from '../../lib/session-store'
import { getTodayState } from '../../lib/today-store'
import { getDaily, getQuestState } from '../../lib/quest-store'
import { finishGuided, type FinishInfo } from '../../lib/session-events'
import { currentDay } from '../../lib/study-day'
import { planShortName } from '../../lib/plans'
import { getRewards } from '../../lib/rewards'
import { friendOptions } from '../../lib/session-friends'
import { peopleNow, streakWords } from '../../lib/shared-streak'
import { needsLeaveSheet, runReducer, startRun, stepSay, whatsLeft } from '../../lib/session-engine'
import {
  DEFAULT_PASSAGE,
  fill,
  getScript,
  passageLabel,
  passageLines,
  type Ctx,
  type Option,
  type Passage,
  type SessionId,
  type Step,
} from '../../lib/session-scripts'
import type { SheepMood } from '../../lib/rive-contract'
import { LambView } from '../ui/LambView'
import { haptic } from '../ui/haptics'
import { Box, EASE_OUT, Txt } from '../quests/parts'
import { BottomSheet, Toast, useToast } from '../study/parts'
import { SoftScroll } from '../ui/SoftScroll'
import { DoneView, type DoneInfo } from './DoneView'
import {
  bodyHeight,
  DOCK,
  FOOT_MIN,
  GAP,
  LINK,
  SHEEP,
  squeeze,
  WORK,
  type Less,
  isShort,
  TIGHT,
} from './layout'
import { ss } from '../../theme/session'
import { DockButton, Pips, Plate, Pop, TextLink, WEB_NO_SELECT } from './parts'
import {
  CardsView,
  ConfirmView,
  FillView,
  HoldView,
  MultiView,
  PickView,
  cardsFor,
  useSaid,
  type StepApi,
} from './steps'
import {
  DoView,
  LetterView,
  MatchView,
  OrderView,
  ScaleView,
  StillView,
  StoryView,
  TruthView,
} from './lesson-steps'
import { WriteView, type WriteAt } from './write'

const MOOD_BACK_MS = 2400

/** The guided session: one task per screen, the sheep talks you through it, a gray button until the step is done. */
export function SessionScreen({ id, ofStudy }: { id: SessionId; ofStudy?: boolean }) {
  const u = useDesignScale()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const reduce = useReducedMotion()
  // Today's session, as it was when the screen opened: midnight changes neither the steps nor the day it counts for.
  const [base] = useState(() => getScript(id))
  const [startedOn] = useState(() => dayKey(new Date()))
  const [questPassage] = useState(() => getDaily().passage)
  const goBack = useLeave(base.from === 'today' ? '/today' : '/quests')
  const circle = useMyCircle().data // none yet for a player who has not made or joined a circle
  const { userId } = useAuthContext()
  const members = useMembers(circle?.id)
  const prayers = usePrayerRequests(circle?.id)
  const sessions = useSessionState()
  const today = useTodayState()
  const streak = useStreak([])
  const shared = useSharedStreak().data
  const toast = useToast()

  // What the session is about, resolved once: today's reading (or the read quest's), the friends of the circle, the Circle quest's friend.
  const study = useCircleStudy(id === 'read' ? circle?.id : undefined).data
  const studyDay = study ? currentDay(study) : null
  const target = (ofStudy && studyDay) || today.readTarget
  const passage = useMemo<Passage>(
    () =>
      base.quest
        ? questPassage
        : target
          ? { book: target.book_id, chapter: target.chapter }
          : DEFAULT_PASSAGE,
    [base, questPassage, target],
  )
  // The circle's question for today's reading, answered in the player's own words after it. Once known, it stays.
  const ofToday =
    studyDay && studyDay.book_id === passage.book && studyDay.chapter === passage.chapter
      ? studyDay.question
      : undefined
  // A resumed run keeps the question it was on, even before (or without) the study being loaded.
  const [question, setQuestion] = useState(() => {
    const saved = sessions.progress[id]?.ctx.circleQuestion
    return typeof saved === 'string' ? saved : ofToday
  })
  if (!question && ofToday) setQuestion(ofToday)
  const script = useMemo(
    () =>
      question
        ? {
            ...base,
            steps: [
              ...base.steps,
              {
                type: 'write',
                key: 'answer',
                title: question,
                say: 'Your circle is reading this too. Your answer stays with you.',
                mood: 'thinking',
                ref: `${passage.book}.${passage.chapter}`,
              } satisfies Step,
            ],
          }
        : base,
    [base, question, passage],
  )
  const total = script.steps.length
  const friends = useMemo(
    () =>
      friendOptions({ members: members.data ?? [], prayers: prayers.data ?? [], me: userId ?? '' }),
    [members.data, prayers.data, userId],
  )
  // The friend of the card, once known, for as long as the screen is open. Before what was saved: that may be someone else.
  const asking = useQuestState().circle
  const [friend, setFriend] = useState(asking)
  if (!friend && asking) setFriend(asking)
  const preset = useMemo(
    (): Ctx => (id === 'qc' && friend ? { who: friend.who, whoId: friend.whoId } : {}),
    [id, friend],
  )

  // The Resume point is read once, when the screen opens; the run is local from then on.
  const [run, dispatch] = useReducer(runReducer, undefined, () =>
    startRun(sessions.progress[id], total),
  )
  const ctx = useMemo<Ctx>(() => ({ ...run.ctx, ...preset }), [preset, run.ctx])
  const step: Step = script.steps[run.i]
  const where = useMemo<WriteAt>(
    () => ({ at: `${startedOn}:${id}:${run.i}`, day: startedOn }),
    [startedOn, id, run.i],
  )
  const typing =
    step.type === 'write' || step.type === 'letter' || (step.type === 'pick' && !!step.sayWhy)

  // ---- the sheep: a line and a mood, each change pops
  const [line, setLine] = useState(() => stepSay(run, step.say, total))
  useSaid(line)
  const [mood, setMoodRaw] = useState<SheepMood>(step.mood)
  const back = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const setMood = useCallback((m: SheepMood, returnTo?: SheepMood) => {
    clearTimeout(back.current)
    setMoodRaw(m)
    if (returnTo) back.current = setTimeout(() => setMoodRaw(returnTo), MOOD_BACK_MS)
  }, [])
  useEffect(() => () => clearTimeout(back.current), [])

  const [dock, setDock] = useState<{
    label: string
    ready: boolean
    go: () => void
    later?: { label: string; onPress: () => void } | null
  }>({
    label: 'Continue',
    ready: false,
    go: () => undefined,
  })
  const [sheet, setSheet] = useState(false)
  const [done, setDone] = useState<(FinishInfo & { d: DoneInfo }) | null>(null)

  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    track('session_started', { session: id, step: run.i })
  }, [id, run.i])

  // Entering a step: the sheep's line and mood for it.
  const entered = useRef(-1)
  useEffect(() => {
    if (entered.current === run.i) return
    entered.current = run.i
    setLine(stepSay(run, step.say, total))
    setMood(step.mood)
  }, [run, step, total, setMood])

  // Callbacks below read the latest run and choices from refs, so they stay the same function between renders.
  const ctxRef = useRef(ctx)
  const runRef = useRef(run)
  useEffect(() => {
    ctxRef.current = ctx
    runRef.current = run
  })

  // A quest of yesterday cannot be picked up again, nor a session that has other steps by now.
  const resumable = useCallback(
    () =>
      !(base.quest && startedOn !== dayKey(new Date())) &&
      JSON.stringify(getScript(id).steps) === JSON.stringify(base.steps),
    [id, base, startedOn],
  )
  const keep = useCallback(() => {
    if (resumable())
      leaveSession(id, runRef.current.i, {
        ...ctxRef.current,
        ...(question && { circleQuestion: question }),
      })
  }, [id, question, resumable])

  const leave = useCallback(() => {
    const r = runRef.current
    if (needsLeaveSheet(r)) keep()
    track('session_left', { session: id, step: r.i })
    goBack()
  }, [id, keep, goBack])

  const onClose = useCallback(() => {
    if (needsLeaveSheet(runRef.current)) setSheet(true)
    else leave()
  }, [leave])

  useEffect(() => {
    if (Platform.OS !== 'android') return // the hardware back button is Android's
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (done) return false
      onClose()
      return true
    })
    return () => sub.remove()
  }, [done, onClose])

  const everyone = members.data
  const finish = useCallback(() => {
    const inCircle = (who: Ctx[string]) => !!everyone?.some((m) => m.user_id === who)
    const info = finishGuided(id, ctxRef.current, passage, new Date(), startedOn)
    // Read the stores right after the finish wrote them: the Done numbers cannot wait for a render.
    const sd = { sprouts: getSessionState().done.length, questsDone: doneCount(getQuestState()) }
    const goals = goalsFor(
      target ? { book_id: target.book_id, chapter: target.chapter, read_minutes: 1 } : null,
    )
    const goalsDone = goals.filter((g) => getTodayState().done.includes(g.key)).length
    const allGoals = goalsDone >= goals.length
    const c = ctxRef.current
    const [headline, lineText] = script.done
    const vars: Ctx = { ...c, passage: passageLabel(passage) }
    const planLine = info.plan
      ? `${planShortName(info.plan.plan)} day ${info.plan.day} is checked off too. `
      : ''
    // The server counts today only once the completion is synced: until then the words add me.
    const words = streakWords(shared, info.first, Number(streak) || 0)
    const d: DoneInfo = {
      headline: allGoals && script.from === 'today' ? 'Day complete' : fill(headline, vars),
      line:
        allGoals && script.from === 'today'
          ? `All three goals walked.${shared === null || (shared && peopleNow(shared).alone) ? ' Your streak is safe.' : ''}`
          : id === 'read'
            ? `${planLine}${fill(lineText, vars)}`
            : // a promise only for a friend in the circle, and not when today's prayer was told before
              /Circle|will know/.test(lineText) && !(info.completed && inCircle(c.whoId))
              ? 'He heard you.'
              : fill(lineText, vars),
      sprouts: sd.sprouts,
      reward: getRewards()?.[script.goal ? 'goal' : 'quest'].words ?? null,
      streak: words.title,
      streakDays: words.sub,
      left: whatsLeft(script.from, {
        goalsDone,
        goalsTotal: goals.length,
        questsDone: sd.questsDone,
        questsTotal: questTotal(getQuestState()),
      }),
    }
    setDone({ ...info, d })
    feedback('done')
    haptic.success()
    setMood('celebrate', 'proud')
    setLine(
      allGoals && script.from === 'today' ? 'Day complete! You walked it all.' : 'You did it, baa!',
    )
  }, [id, passage, target, script, startedOn, streak, shared, everyone, setMood])

  const next = useCallback(() => {
    const r = runRef.current
    track('step_completed', { session: id, step: r.i })
    if (r.i >= total - 1) finish()
    dispatch({ type: 'next', total })
  }, [id, total, finish])

  // The api is the same object for the life of the screen (steps put it in effect deps), so it reaches the latest
  // callbacks through refs instead of closing over them.
  const latest = useRef({ next, leave, keep, toast: toast.show })
  useEffect(() => {
    latest.current = { next, leave, keep, toast: toast.show }
  })
  const api = useMemo<StepApi>(
    () => ({
      dock: setDock,
      say: (l, m) => {
        setLine(l)
        if (m) setMood(m, 'idle')
      },
      mood: (m) => setMood(m, 'idle'),
      choose: (key, value, extra) => dispatch({ type: 'choose', key, value, extra }),
      touch: () => dispatch({ type: 'touch' }),
      next: () => latest.current.next(),
      toast: (t) => latest.current.toast(t),
      leave: () => latest.current.leave(),
      keep: () => latest.current.keep(),
    }),
    [setMood],
  )

  const width = 299 * u
  const link = !!done || !!dock.later
  // known before anything is measured, and corrected by what is measured
  const { height } = useWindowDimensions()
  const guess = bodyHeight(height, insets, u, link)
  const tight = isShort(height, u) ? TIGHT : { sheep: 0, card: 0 }
  const [measured, setMeasured] = useState<number | null>(null)
  const body = measured ?? guess
  const [words, setWords] = useState(0)
  const less = squeeze(body / u, words)
  // what of the footer still shows over an open keyboard
  const foot =
    (GAP + DOCK + (link ? LINK : 0)) * u + Math.max(insets.bottom, FOOT_MIN) - insets.bottom
  const heading = (
    <>
      <Txt
        testID="step-title"
        accessibilityRole="header"
        size={15}
        weight={700}
        lineHeight={18}
        color={ss.ink}
      >
        {fill(step.title, ctx)}
      </Txt>
      {!!step.sub && (
        <Txt
          testID="step-sub"
          size={10}
          weight={500}
          lineHeight={13}
          color={ss.muted}
          style={{ marginTop: 4 * u }}
        >
          {fill(step.sub, ctx)}
        </Txt>
      )}
    </>
  )
  const stepBody = (
    <StepBody
      key={run.i}
      step={step}
      ctx={ctx}
      color={script.color}
      api={api}
      passage={passage}
      friends={friends}
      where={where}
    />
  )
  const dockOnly = done
    ? {
        label: `Back to ${script.from === 'today' ? 'Today' : 'Quests'}`,
        ready: true,
        go: goBack,
      }
    : dock

  return (
    <View testID="session-screen" style={{ flex: 1, backgroundColor: script.bg }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0 }}>
        <Svg width={width} height={140 * u} viewBox="0 0 299 140">
          <Path d="M0 60Q80 20 160 50T299 36V140H0Z" fill={ss.hill} opacity={0.05} />
          <Path d="M0 84Q100 52 190 76T299 66V140H0Z" fill={ss.hill} opacity={0.05} />
        </Svg>
      </View>
      <View style={{ height: insets.top }} />
      <SoftScroll
        testID="session-body"
        color={script.bg}
        as={KeyboardAwareScrollView as never}
        bottomOffset={foot + 16}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        showsVerticalScrollIndicator={false}
        onLayout={(e) => setMeasured(e.nativeEvent.layout.height)}
        style={{ flexBasis: 0 }}
        contentContainerStyle={
          done || typing
            ? { minHeight: body }
            : { height: Math.max(body, (WORK.top - tight.card + WORK.least) * u) }
        }
      >
        {!done && (
          <>
            <Box x={12} y={16}>
              <Pressable
                testID="close"
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Leave"
                hitSlop={7 * u}
                style={{
                  width: 30 * u,
                  height: 30 * u,
                  borderRadius: 30 * u,
                  backgroundColor: ss.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                  ...WEB_NO_SELECT,
                }}
              >
                <Txt size={15} weight={700} color={ss.close}>
                  ×
                </Txt>
              </Pressable>
            </Box>
            <Box x={52} y={27} w={195}>
              <Pips i={run.i} total={total} color={script.color} />
            </Box>
            <Box style={{ right: 14 * u, top: 23 * u }}>
              <Txt
                testID="step-count"
                size={10}
                weight={700}
                color={ss.stepInk}
                style={{ opacity: 0.75 }}
              >{`${run.i + 1} / ${total}`}</Txt>
            </Box>
          </>
        )}

        <SheepBox done={!!done} mood={mood} reduce={reduce} less={less} up={tight.sheep} />

        {!done && (
          <>
            <Box x={104} y={66 - tight.sheep} w={182}>
              <Pop token={line}>
                <Plate radius={14} lift={2} style={{ minHeight: 44 * u }}>
                  <View
                    style={{
                      minHeight: 44 * u,
                      paddingVertical: 9 * u,
                      paddingHorizontal: 12 * u,
                      justifyContent: 'center',
                    }}
                  >
                    <Txt
                      testID="sheep-say"
                      size={11}
                      weight={600}
                      lineHeight={14}
                      color={ss.say}
                      accessibilityLiveRegion="polite"
                      accessibilityLabel={`Sheep says: ${line}`}
                    >
                      {line}
                    </Txt>
                  </View>
                </Plate>
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: -6 * u,
                    top: 20 * u,
                    width: 12 * u,
                    height: 12 * u,
                    backgroundColor: ss.white,
                    borderRadius: 2 * u,
                    transform: [{ rotate: '45deg' }],
                  }}
                />
              </Pop>
            </Box>
            {typing ? (
              // in the flow, so it grows with what is written and the screen scrolls it clear of the keyboard
              <View
                style={{
                  marginTop: (WORK.top - tight.card) * u,
                  marginHorizontal: 12 * u,
                  marginBottom: 3 * u,
                }}
              >
                <Plate radius={18} lift={3}>
                  <View
                    style={{ paddingTop: 16 * u, paddingHorizontal: 14 * u, paddingBottom: 14 * u }}
                  >
                    {heading}
                    <View testID="step-body" style={{ marginTop: 12 * u }}>
                      {stepBody}
                    </View>
                  </View>
                </Plate>
              </View>
            ) : (
              <Box x={12} y={WORK.top - tight.card} w={275} style={{ bottom: 3 * u }}>
                <Plate radius={18} lift={3} fill>
                  <View style={{ flex: 1, paddingTop: 16 * u, paddingHorizontal: 14 * u }}>
                    {heading}
                    <SoftScroll
                      key={run.i}
                      testID="step-body"
                      color={ss.white}
                      style={{ marginTop: 12 * u }}
                      contentContainerStyle={{ paddingBottom: 14 * u }}
                      showsVerticalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                    >
                      {stepBody}
                    </SoftScroll>
                  </View>
                </Plate>
              </Box>
            )}
          </>
        )}

        {done && <DoneView d={done.d} less={less} onWords={setWords} />}
      </SoftScroll>
      {/* on the bottom safe area, whatever the body above it does; over the keyboard while it is up */}
      <KeyboardStickyView
        offset={{ closed: 0, opened: insets.bottom }}
        style={{
          backgroundColor: typing && !done ? script.bg : undefined,
          paddingTop: GAP * u,
          paddingHorizontal: 12 * u,
          paddingBottom: Math.max(insets.bottom, FOOT_MIN),
        }}
      >
        <View style={{ height: DOCK * u }}>
          <DockButton
            testID="dock"
            label={dockOnly.label}
            ready={dockOnly.ready}
            onPress={dockOnly.go}
          />
        </View>
        {link && (
          <View style={{ height: LINK * u, justifyContent: 'flex-end' }}>
            <TextLink
              testID={done ? 'pasture' : 'later'}
              label={done ? 'Visit the pasture' : dock.later!.label}
              size={10.5}
              color={ss.stepInk}
              opacity={0.8}
              onPress={done ? () => router.replace('/pasture') : dock.later!.onPress}
            />
          </View>
        )}
      </KeyboardStickyView>

      <Toast text={toast.text} visible={toast.visible} top={150 + insets.top / u} />

      <BottomSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        height={200}
        label="Leave for now?"
      >
        <Box x={0} y={22} w={299}>
          <Txt
            size={15}
            weight={700}
            color={ss.ink}
            style={{ textAlign: 'center' }}
            accessibilityRole="header"
          >
            Leave for now?
          </Txt>
        </Box>
        <Box x={16} y={46} w={267}>
          <Txt
            size={10.5}
            weight={500}
            lineHeight={14}
            color={ss.sheetInk}
            style={{ textAlign: 'center' }}
          >
            Your progress is saved. You can pick it up from the same step.
          </Txt>
        </Box>
        <Box x={16} y={78} w={267}>
          <DockButton
            testID="keep-going"
            label="Keep going"
            ready
            onPress={() => setSheet(false)}
          />
        </Box>
        <Box x={16} y={132} w={267} style={{ alignItems: 'center' }}>
          <TextLink
            testID="save-leave"
            label="Save and leave"
            size={11}
            color={ss.leave}
            underline={false}
            onPress={leave}
          />
        </Box>
      </BottomSheet>
    </View>
  )
}

/** The sheep: small at the left while you work, big in the middle when you are done (it slides over in half a second). */
function SheepBox({
  done,
  mood,
  reduce,
  less,
  up,
}: {
  done: boolean
  mood: SheepMood
  reduce: boolean
  less: Less
  /** How much higher than usual it stands at work. */
  up: number
}) {
  const u = useDesignScale()
  const p = useSharedValue(done ? 1 : 0)
  useEffect(() => {
    p.set(withTiming(done ? 1 : 0, { duration: reduce ? 0 : 500, easing: EASE_OUT }))
  }, [done, reduce, p])
  // Drawn at the work size and scaled up for Done, so the Rive sheep never resizes mid-flight.
  const big = (SHEEP.done - less.sheep) / SHEEP.work,
    left = (299 - SHEEP.done + less.sheep) / 2 - 1, // where 84 centers it at full size
    top = SHEEP.top - less.above,
    work = 58 - up
  const anim = useAnimatedStyle(() => ({
    left: (8 + (left - 8) * p.get()) * u,
    top: (work + (top - work) * p.get()) * u,
    transform: [{ scale: 1 + (big - 1) * p.get() }],
  }))
  return (
    <Animated.View
      testID="sheep-main"
      pointerEvents="none"
      style={[
        { position: 'absolute', width: 88 * u, height: 86 * u, transformOrigin: 'top left' },
        anim,
      ]}
    >
      <LambView view="front" look="default" size={86 * u} mood={mood} />
    </Animated.View>
  )
}

function StepBody({
  step,
  ctx,
  color,
  api,
  passage,
  friends,
  where,
}: {
  where: WriteAt
  step: Step
  ctx: Ctx
  color: string
  api: StepApi
  passage: Passage
  friends: Option[]
}) {
  const common = { api, ctx, color }
  switch (step.type) {
    case 'cards':
      return <CardsView {...common} step={step} cards={cardsFor(step, passage)} />
    case 'pick': {
      const opts =
        step.opts === 'lines'
          ? passageLines(passage)
          : step.opts === 'friends'
            ? friends
            : step.opts
      return (
        <PickView
          {...common}
          step={step}
          opts={opts}
          where={where}
          verse={step.opts === 'lines' ? `${passage.book}.${passage.chapter}` : null}
        />
      )
    }
    case 'multi':
      return <MultiView {...common} step={step} />
    case 'hold':
      return <HoldView {...common} step={step} />
    case 'fill':
      return <FillView {...common} step={step} />
    case 'confirm':
      return <ConfirmView {...common} step={step} />
    case 'write':
      return <WriteView {...common} step={step} where={where} />
    case 'story':
      return <StoryView {...common} step={step} />
    case 'letter':
      return <LetterView {...common} step={step} where={where} />
    case 'still':
      return <StillView {...common} step={step} />
    case 'order':
      return <OrderView {...common} step={step} />
    case 'match':
      return <MatchView {...common} step={step} />
    case 'truth':
      return <TruthView {...common} step={step} where={where} />
    case 'scale':
      return <ScaleView {...common} step={step} where={where} />
    case 'do':
      return <DoView {...common} step={step} />
  }
}
