/**
 * The steps a lesson can have since 2027: story, letter, still, order, match, truth, scale and do. Built from the parts of the
 * first six (steps.tsx) and, for the player's own words, of `write`.
 */
import { useEffect, useMemo, useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { getDraft, newEntryId, saveEntry, setDraft } from '../../lib/journal-store'
import { BREATH_MS, mixed, quietLeft } from '../../lib/session-engine'
import { feedback } from '../../lib/session-feedback'
import {
  fill,
  refCard,
  type DoStep,
  type LetterStep,
  type MatchStep,
  type OrderStep,
  type ScaleStep,
  type StillStep,
  type StoryStep,
  type TruthStep,
  type WriteStep,
} from '../../lib/session-scripts'
import type { SheepMood } from '../../lib/rive-contract'
import { forgetReminder, remindTonight } from '../../services/remind'
import { ss } from '../../theme/session'
import { Txt } from '../quests/parts'
import { WEB_NO_SELECT } from './parts'
import { OptionRow, Pages, PickView, useSaid, type Common } from './steps'
import { WriteView, type WriteAt } from './write'

// ---------------------------------------------------------------- story

function StoryPage({ text }: { text: string }) {
  useSaid(text)
  return (
    <Txt
      testID="story-page"
      size={13}
      weight={400}
      lineHeight={20}
      color={ss.creamInk}
      accessibilityLiveRegion="polite"
    >
      {text}
    </Txt>
  )
}

export function StoryView({ step, api, color }: Common & { step: StoryStep }) {
  return (
    <Pages n={step.pages.length} tap api={api} color={color}>
      {(k) => <StoryPage text={step.pages[k]} />}
    </Pages>
  )
}

// ---------------------------------------------------------------- letter

/** A hand that every phone has. */
const HAND = Platform.select({ ios: 'Noteworthy', android: 'casual', default: 'cursive' })

export function LetterView({
  step,
  ctx,
  color,
  api,
  where,
}: Common & { step: LetterStep; where: WriteAt }) {
  const u = useDesignScale()
  const draft = `${where.at}:0`
  const [mine, setMine] = useState(() => !!getDraft(draft)) // begun before the app was closed
  const write = useMemo(
    (): WriteStep => ({ ...step, type: 'write', key: 'letter', kind: 'prayer' }),
    [step],
  )
  const { dock, next, touch } = api
  useEffect(() => {
    if (mine) return
    dock({
      label: 'Make it mine',
      ready: true,
      go: () => {
        touch()
        if (!getDraft(draft)) setDraft(draft, `${step.lines[0]}\n`)
        setMine(true)
      },
      later: { label: 'Amen', onPress: next },
    })
  }, [mine, draft, step, dock, touch, next])
  if (mine)
    return (
      <WriteView
        step={write}
        ctx={ctx}
        color={color}
        api={api}
        where={where}
        opened={step.lines[0]}
      />
    )
  return (
    <View
      testID="letter"
      style={{
        borderRadius: 6 * u,
        backgroundColor: ss.cream,
        paddingVertical: 14 * u,
        paddingLeft: 24 * u,
        paddingRight: 12 * u,
        gap: 9 * u,
      }}
    >
      {/* the red line of a school notebook */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 15 * u,
          top: 0,
          bottom: 0,
          width: 1,
          backgroundColor: ss.no,
          opacity: 0.5,
        }}
      />
      {step.lines.map((line, k) => (
        <Txt
          key={k}
          size={14}
          lineHeight={22}
          color={ss.creamInk}
          style={{ fontFamily: HAND, borderBottomWidth: 1, borderBottomColor: ss.dot }}
        >
          {line}
        </Txt>
      ))}
    </View>
  )
}

// ---------------------------------------------------------------- still

export function StillView({ step, api, color }: Common & { step: StillStep }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const verse = refCard(step.ref)
  const [since] = useState(() => Date.now())
  const [left, setLeft] = useState<number>(step.seconds)
  const over = left === 0
  const { dock, say, touch, next } = api
  useEffect(() => {
    if (over) return
    const t = setInterval(() => setLeft(quietLeft(since, Date.now(), step.seconds)), 1000)
    return () => clearInterval(t)
  }, [over, since, step])
  useEffect(() => {
    dock({
      label: over ? 'Amen' : 'I am ready to go on',
      ready: true,
      go: () => {
        touch()
        next()
      },
    })
    if (over) say('That was good. Thank you for staying.', 'happy')
  }, [over, dock, say, touch, next])

  const breath = useSharedValue(0)
  useEffect(() => {
    if (reduce || over) return
    breath.set(
      withRepeat(
        withTiming(1, { duration: BREATH_MS / 2, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      ),
    )
    return () => cancelAnimation(breath)
  }, [reduce, over, breath])
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 0.72 + 0.28 * breath.get() }] }))
  const size = 104 * u
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  return (
    <View style={{ alignItems: 'center', gap: 10 * u }}>
      <Txt
        testID="still-verse"
        size={12.5}
        weight={500}
        lineHeight={18}
        color={ss.creamInk}
        style={{ textAlign: 'center' }}
      >
        {verse.verses.map((v) => v.text).join(' ')}
      </Txt>
      <Txt size={9} weight={700} color={ss.gold}>
        {verse.label.toUpperCase()}
      </Txt>
      <View
        accessible
        accessibilityRole="timer"
        accessibilityLabel={over ? 'The quiet is over' : `${step.seconds} seconds of quiet`}
        style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      >
        <Animated.View style={[{ position: 'absolute', width: size, height: size }, ring]}>
          <Svg width={size} height={size} viewBox="0 0 104 104">
            <Circle cx={52} cy={52} r={50} fill={color} opacity={0.14} />
            <Circle cx={52} cy={52} r={46} fill="none" stroke={color} strokeWidth={5} />
          </Svg>
        </Animated.View>
        <Txt testID="still-left" size={13} weight={600} color={ss.ink}>
          {clock}
        </Txt>
      </View>
      <Txt size={9.5} weight={500} color={ss.muted}>
        {reduce ? 'Breathe slowly.' : 'Breathe with the ring.'}
      </Txt>
    </View>
  )
}

// ---------------------------------------------------------------- order

const NTH = ['first', 'second', 'third', 'fourth', 'fifth']

export function OrderView({ step, api, color }: Common & { step: OrderStep }) {
  const u = useDesignScale()
  const shown = useMemo(() => mixed(step.items), [step])
  /** How many are in their place: the next one to find. */
  const [n, setN] = useState(0)
  const [miss, setMiss] = useState(-1)
  const { dock, say, mood, touch, next } = api
  const done = n === step.items.length
  useEffect(() => {
    dock({ label: 'Continue', ready: done, go: () => done && next() })
  }, [done, dock, next])
  const tap = (k: number) => {
    touch()
    if (k !== n) {
      setMiss(k)
      say('Almost. Something else came before that.', 'thinking')
      return feedback('wrong')
    }
    setMiss(-1)
    setN(n + 1)
    if (n + 1 < step.items.length) return mood('happy')
    say(step.yes, 'excited')
    feedback('correct')
  }
  const find = done ? 'All in order.' : `Tap the ${NTH[n]} one.`
  useSaid(find)
  return (
    <View style={{ gap: 7 * u }}>
      <Txt size={9.5} weight={600} color={ss.muted} accessibilityLiveRegion="polite" testID="find">
        {find}
      </Txt>
      {shown.map((k) => (
        <OptionRow
          key={k}
          testID={`order-${k}`}
          role="button"
          label={step.items[k]}
          color={color}
          locked={k < n}
          result={k < n ? 'right' : k === miss ? 'wrong' : undefined}
          rightMark={`✓ ${k + 1}`}
          rightSaid={NTH[k]}
          onPress={() => tap(k)}
        />
      ))}
    </View>
  )
}

// ---------------------------------------------------------------- match

export function MatchView({ step, api, color }: Common & { step: MatchStep }) {
  const u = useDesignScale()
  const shown = useMemo(() => mixed(step.pairs.map((p) => p[1])), [step])
  const [n, setN] = useState(0)
  const [miss, setMiss] = useState(-1)
  const { dock, say, mood, touch, next } = api
  const done = n === step.pairs.length
  useEffect(() => {
    dock({ label: 'Continue', ready: done, go: () => done && next() })
  }, [done, dock, next])
  const tap = (k: number) => {
    touch()
    if (k !== n) {
      setMiss(k)
      say('Almost. Try another one.', 'thinking')
      return feedback('wrong')
    }
    setMiss(-1)
    setN(n + 1)
    if (n + 1 < step.pairs.length) return mood('happy')
    say(step.yes, 'excited')
    feedback('correct')
  }
  const find = done ? 'Every pair is found.' : `Find the pair of: ${step.pairs[n][0]}`
  useSaid(find)
  return (
    <View style={{ gap: 7 * u }}>
      <View
        style={{
          borderRadius: 14 * u,
          backgroundColor: ss.cream,
          paddingVertical: 11 * u,
          paddingHorizontal: 13 * u,
        }}
      >
        <Txt
          testID="match-left"
          size={13}
          weight={700}
          color={ss.creamInk}
          accessibilityLiveRegion="polite"
          accessibilityLabel={find}
          style={{ textAlign: 'center' }}
        >
          {done ? 'Every pair is found.' : `${step.pairs[n][0]} …`}
        </Txt>
      </View>
      {shown.map((k) => (
        <OptionRow
          key={k}
          testID={`match-${k}`}
          role="button"
          label={k < n ? `${step.pairs[k][0]}: ${step.pairs[k][1]}` : step.pairs[k][1]}
          color={color}
          locked={k < n}
          result={k < n ? 'right' : k === miss ? 'wrong' : undefined}
          rightMark="✓"
          rightSaid="a pair"
          onPress={() => tap(k)}
        />
      ))}
    </View>
  )
}

// ---------------------------------------------------------------- truth

/** A quiz of two answers, whose why ends with the verse. */
export function TruthView({
  step,
  where,
  ...common
}: Common & { step: TruthStep; where: WriteAt }) {
  const u = useDesignScale()
  const quiz = useMemo(() => {
    const { label, verses } = refCard(step.ref)
    const verse = `${label}: “${verses.map((v) => v.text).join(' ')}”`
    return {
      ...step,
      type: 'pick' as const,
      opts: ['True', 'Not quite'],
      ok: step.ok ? 0 : 1,
      why: `${step.why}\n${verse}`,
    }
  }, [step])
  return (
    <View style={{ gap: 9 * u }}>
      <Txt testID="truth-text" size={13} weight={500} lineHeight={19} color={ss.creamInk}>
        {step.text}
      </Txt>
      <PickView {...common} step={quiz} opts={quiz.opts} where={where} verse={step.ref} />
    </View>
  )
}

// ---------------------------------------------------------------- scale

/** From empty to full. None of them is a better answer. */
const CUPS: { label: string; mouth: string; say: string; mood: SheepMood }[] = [
  {
    label: 'Empty',
    mouth: 'M11 25Q18 17 25 25',
    say: 'Thank you for telling me. Lean here.',
    mood: 'sad',
  },
  {
    label: 'Low',
    mouth: 'M12 24Q18 20 24 24',
    say: 'That is all right. We go slowly today.',
    mood: 'encouraging',
  },
  {
    label: 'Half full',
    mouth: 'M12 23H24',
    say: 'Somewhere in between. I know that one.',
    mood: 'thinking',
  },
  {
    label: 'Nearly full',
    mouth: 'M12 22Q18 26 24 22',
    say: 'That is nice to hear, baa.',
    mood: 'happy',
  },
  {
    label: 'Running over',
    mouth: 'M11 21Q18 30 25 21',
    say: 'Baa! There is some to share.',
    mood: 'excited',
  },
]

export function ScaleView({
  step,
  ctx,
  api,
  color,
  where,
}: Common & { step: ScaleStep; where: WriteAt }) {
  const u = useDesignScale()
  const [sel, setSel] = useState(-1)
  const [entry] = useState(newEntryId) // a double tap keeps one
  const { dock, say, touch, next } = api
  const question = fill(step.title, ctx)
  useEffect(() => {
    dock({
      label: 'Keep it',
      ready: sel >= 0,
      go: () => {
        if (sel < 0) return
        saveEntry({
          id: entry,
          day: where.day,
          kind: 'journal',
          question,
          body: CUPS[sel].label,
          ref: null,
          createdAt: Date.now(),
        })
        next()
      },
      later: { label: 'Skip', onPress: next },
    })
  }, [sel, entry, question, where, dock, next])
  return (
    <View style={{ gap: 10 * u }}>
      <View
        accessibilityRole="radiogroup"
        style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 * u }}
      >
        {CUPS.map((c, k) => {
          const on = sel === k
          return (
            <Pressable
              key={c.label}
              testID={`face-${k}`}
              onPress={() => {
                setSel(k)
                touch()
                say(c.say, c.mood)
              }}
              accessibilityRole="radio"
              accessibilityLabel={c.label}
              accessibilityState={{ selected: on }}
              style={{ width: 46 * u, height: 46 * u, ...WEB_NO_SELECT }}
            >
              <Svg width={46 * u} height={46 * u} viewBox="-2 -2 40 40">
                <Circle
                  cx={18}
                  cy={18}
                  r={16.5}
                  fill={on ? ss.cream : ss.field}
                  stroke={on ? color : ss.radio}
                  strokeWidth={on ? 3 : 1.5}
                />
                <Circle cx={12.5} cy={14.5} r={1.9} fill={ss.ink} />
                <Circle cx={23.5} cy={14.5} r={1.9} fill={ss.ink} />
                <Path
                  d={c.mouth}
                  fill="none"
                  stroke={ss.ink}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              </Svg>
            </Pressable>
          )
        })}
      </View>
      <Txt
        testID="scale-label"
        size={11}
        weight={600}
        color={ss.ink}
        style={{ textAlign: 'center' }}
      >
        {sel < 0 ? ' ' : CUPS[sel].label}
      </Txt>
      <Txt size={9} weight={600} color={ss.muted} style={{ textAlign: 'center' }}>
        Only you can see this.
      </Txt>
    </View>
  )
}

// ---------------------------------------------------------------- do

export function DoView({ step, ctx, api }: Common & { step: DoStep }) {
  const u = useDesignScale()
  const body = fill(step.body, ctx)
  /** Asked for a reminder: what came of it has been said, and leaving is next. */
  const [asked, setAsked] = useState(false)
  const { dock, say, touch, next, leave } = api
  useEffect(() => {
    dock({
      label: 'I did it',
      ready: true,
      go: () => {
        touch()
        void forgetReminder()
        next()
      },
      later: asked
        ? { label: 'See you later', onPress: leave }
        : {
            label: 'Remind me tonight',
            onPress: () => {
              touch()
              setAsked(true)
              void remindTonight(fill(step.body, {})).then((at) =>
                say(
                  at
                    ? `I will remind you at ${at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
                    : 'I cannot remind you tonight, but it waits for you here.',
                  'encouraging',
                ),
              )
            },
          },
    })
  }, [asked, step, dock, say, touch, next, leave])
  return (
    <View
      style={{
        borderRadius: 14 * u,
        backgroundColor: ss.confirm,
        paddingVertical: 16 * u,
        paddingHorizontal: 14 * u,
        minHeight: 110 * u,
        justifyContent: 'center',
        gap: 8 * u,
      }}
    >
      <Txt
        testID="do-body"
        size={13}
        weight={600}
        lineHeight={18}
        color={ss.confirmInk}
        style={{ textAlign: 'center' }}
      >
        {body}
      </Txt>
      {!!step.note && (
        <Txt size={9.5} weight={500} color={ss.confirmNote} style={{ textAlign: 'center' }}>
          {fill(step.note, ctx)}
        </Txt>
      )}
    </View>
  )
}
