/**
 * The step types of a guided session. Each one owns its small local state (which card, what is picked, how long the
 * hold has run) and reports up through `StepApi`: the dock button (label, ready, what it does), the sheep's line and mood,
 * and what was chosen (which Resume saves). The decisions themselves are pure functions in lib/session-engine.ts.
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Platform, Pressable, View, useWindowDimensions } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import {
  HOLD_MS,
  fillTap,
  holdProgress,
  holdRelease,
  multiToggle,
  pickChoice,
  pickResult,
} from '../../lib/session-engine'
import {
  fill,
  fillText,
  optLabel,
  passageCards,
  parseRef,
  refCard,
  refVerses,
  type Card,
  type CardsStep,
  type ConfirmStep,
  type Ctx,
  type FillStep,
  type HoldStep,
  type MultiStep,
  type Option,
  type Passage,
  type PickStep,
} from '../../lib/session-scripts'
import { feedback } from '../../lib/session-feedback'
import type { SheepMood } from '../../lib/rive-contract'
import { Pray } from '../quests/icons'
import { Txt } from '../quests/parts'
import { ss } from '../../theme/session'
import { sup } from '../../lib/reader-verses'
import { AnswerField } from '../journal/AnswerField'
import { isShort } from './layout'
import { TextLink, WEB_NO_SELECT } from './parts'
import { keepDrafts, useDrafts, type WriteAt } from './write'

export type StepApi = {
  /** What the dock button shows and does now. */
  dock: (d: {
    label: string
    ready: boolean
    go: () => void
    later?: { label: string; onPress: () => void } | null
  }) => void
  /** The sheep says a new line (and optionally changes mood). */
  say: (line: string, mood?: SheepMood) => void
  mood: (mood: SheepMood) => void
  choose: (key: string, value: string | string[], extra?: Ctx) => void
  touch: () => void
  next: () => void
  toast: (text: string) => void
  /** Save the Resume point and leave. */
  leave: () => void
  /** Save the Resume point and stay. */
  keep: () => void
}

export type Common = { api: StepApi; ctx: Ctx; color: string }

// ---------------------------------------------------------------- cards

/** iOS has no live regions: a voice says there what changed on the screen, but not what it began with. */
export function useSaid(text: string) {
  const said = useRef(text)
  useEffect(() => {
    if (said.current === text) return
    said.current = text
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text)
  }, [text])
}

/** Cream paper, one page at a time: the dock button goes on, and with `tap` the paper does too. */
export function Pages({
  n,
  tap,
  api,
  color,
  children,
}: {
  n: number
  tap?: boolean
  api: StepApi
  color: string
  children: (page: number) => ReactNode
}) {
  const u = useDesignScale()
  const { height } = useWindowDimensions()
  const [page, setK] = useState(0)
  const k = Math.min(page, n - 1)
  const last = k >= n - 1
  const { dock, mood, touch, next } = api
  const turn = useCallback(() => {
    touch()
    setK(k + 1)
    mood('curious')
  }, [k, touch, mood])
  useEffect(() => {
    dock({
      label: last ? 'Continue' : 'Next',
      ready: true,
      go: () => {
        if (!last) return turn()
        touch()
        next()
      },
    })
  }, [last, turn, dock, touch, next])
  return (
    <View style={{ gap: 7 * u }}>
      <Pressable
        testID="reading-card"
        // for a finger only: a screen reader reads the words in it, and goes on with the button
        accessible={false}
        disabled={!tap || last}
        onPress={turn}
        style={{
          borderRadius: 14 * u,
          backgroundColor: ss.cream,
          paddingVertical: 12 * u,
          paddingHorizontal: 13 * u,
          minHeight: (isShort(height, u) ? 0 : 178) * u, // a short phone has no room for empty paper
        }}
      >
        {children(k)}
      </Pressable>
      {n > 1 && (
        <View
          accessibilityLabel={`Card ${k + 1} of ${n}`}
          accessible
          style={{ flexDirection: 'row', gap: 5 * u, justifyContent: 'center', marginTop: 1 * u }}
        >
          {Array.from({ length: n }, (_, j) => (
            <View
              key={j}
              style={{
                width: (j === k ? 16 : 6) * u,
                height: 6 * u,
                borderRadius: 9 * u,
                backgroundColor: j === k ? color : ss.dot,
              }}
            />
          ))}
        </View>
      )}
    </View>
  )
}

export function CardsView({
  step,
  cards,
  api,
  color,
}: Common & { step: CardsStep; cards: Card[] }) {
  const u = useDesignScale()
  return (
    <Pages n={cards.length} api={api} color={color}>
      {(k) => (
        <>
          <Txt
            size={9}
            weight={700}
            color={ss.gold}
            style={{ letterSpacing: 9 * u * 0.05, marginBottom: 8 * u }}
          >
            {cards[k].label.toUpperCase()}
          </Txt>
          {step.big ? (
            <Txt size={15} weight={500} lineHeight={23} color={ss.creamInk}>
              {cards[k].verses.map((v) => v.text).join(' ')}
            </Txt>
          ) : (
            <Txt size={13} weight={400} lineHeight={20} color={ss.creamInk}>
              {cards[k].verses.map((v) => (
                <Fragment key={v.verse}>
                  <Txt size={9} weight={700} color={ss.goldNum}>
                    {sup(v.verse)}
                  </Txt>
                  {v.text}{' '}
                </Fragment>
              ))}
            </Txt>
          )}
        </>
      )}
    </Pages>
  )
}

/** A cards step's cards: fixed refs, or the passage the session is about. */
export const cardsFor = (step: CardsStep, passage: Passage): Card[] =>
  step.cards === 'passage' ? passageCards(passage) : step.cards.map(refCard)

/** One answer to tap. Right and wrong are said in words and a mark, never by color alone. */
export function OptionRow({
  label,
  sub,
  testID,
  color,
  selected = false,
  locked = false,
  result,
  rightMark = '✓ Right',
  rightSaid = 'correct answer',
  role = 'radio',
  half,
  onPress,
}: {
  label: string
  sub?: string
  testID: string
  color: string
  selected?: boolean
  locked?: boolean
  result?: 'right' | 'wrong'
  rightMark?: string
  rightSaid?: string
  role?: 'radio' | 'button'
  /** Two stand in a row. */
  half?: boolean
  onPress: () => void
}) {
  const u = useDesignScale()
  const right = result === 'right'
  const wrong = result === 'wrong'
  const tone = right ? ss.ok : wrong ? ss.no : color
  const lit = right || wrong || (selected && !locked)
  return (
    <View style={half && { width: '48.5%' }}>
      {lit && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 2 * u,
            bottom: -2 * u,
            borderRadius: 13 * u,
            backgroundColor: tone,
          }}
        />
      )}
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole={role}
        accessibilityLabel={`${label}${sub ? `, ${sub}` : ''}${right ? `, ${rightSaid}` : wrong ? ', not the right answer' : ''}`}
        disabled={(role === 'button' && locked) || undefined} // false would hide the state below
        accessibilityState={{ selected, disabled: locked }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 9 * u,
          borderWidth: 2 * u,
          borderRadius: 13 * u,
          paddingVertical: 8 * u,
          paddingHorizontal: 10 * u,
          minHeight: 34 * u, // 44 px on a 390-wide phone
          borderColor: lit ? tone : ss.hair,
          backgroundColor: right ? ss.okBg : wrong ? ss.noBg : lit ? ss.white : ss.field,
          ...WEB_NO_SELECT,
        }}
      >
        <View
          style={{
            width: 16 * u,
            height: 16 * u,
            borderRadius: 16 * u,
            borderWidth: 2 * u,
            borderColor: lit ? tone : ss.radio,
            backgroundColor: lit ? tone : ss.white,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {lit && (
            <View
              style={{
                width: 6 * u,
                height: 6 * u,
                borderRadius: 6 * u,
                backgroundColor: ss.white,
              }}
            />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={11} weight={600} lineHeight={14} color={ss.ink}>
            {label}
          </Txt>
          {!!sub && (
            <Txt size={8.5} weight={500} color={ss.muted} style={{ marginTop: 1 * u }}>
              {sub}
            </Txt>
          )}
        </View>
        {(right || wrong) && (
          <Txt size={10} weight={700} color={right ? ss.ok : ss.no}>
            {right ? rightMark : '✕ Not this'}
          </Txt>
        )}
      </Pressable>
    </View>
  )
}

// ---------------------------------------------------------------- pick (and quiz)

export function PickView({
  step,
  opts,
  ctx,
  api,
  color,
  where,
  verse,
}: Common & { step: PickStep; opts: Option[]; where: WriteAt; verse: string | null }) {
  const u = useDesignScale()
  const [sel, setSel] = useState(-1)
  const [checked, setChecked] = useState(false)
  const quiz = step.ok !== undefined
  const why = useDrafts(where.at, 1, api)
  const [saying, setSaying] = useState(() => !!why.texts[0])
  const picked = sel >= 0 ? optLabel(opts[sel]) : ''
  const question = `${fill(step.title, ctx)} ${picked}`
  const { dock, say, mood, choose, next } = api
  useEffect(() => {
    dock({
      label: quiz && !checked ? 'Check' : 'Continue',
      ready: sel >= 0,
      go: () => {
        if (sel < 0) return
        if (quiz && !checked) {
          const r = pickResult(step, sel)!
          setChecked(true)
          say(r.line, r.mood)
          feedback(r.good ? 'correct' : 'wrong')
          return
        }
        if (step.sayWhy) keepDrafts(where, 1, { kind: 'reflection', question, ref: verse })
        next()
      },
    })
  }, [sel, checked, quiz, step, dock, say, next, where, question, verse])
  const press = (k: number) => {
    if (checked) return
    setSel(k)
    const c = pickChoice(step.key ?? 'pick', opts[k])
    if (step.key) choose(step.key, c.value, c.extra)
    else api.touch()
    mood('happy')
  }
  const res = checked ? pickResult(step, sel) : null
  // More than four single words stand two in a row: on a small phone six rows are taller than the card.
  const pairs =
    opts.length > 4 &&
    !quiz &&
    !step.sayWhy && // what those add below needs the whole width
    opts.every((o) => /^\S{1,10}$/.test(optLabel(o)) && !(typeof o === 'object' && o.sub))
  return (
    <View
      style={{
        gap: 7 * u,
        ...(pairs && { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }),
      }}
    >
      {opts.map((o, k) => (
        <OptionRow
          key={k}
          half={pairs}
          testID={`opt-${k}`}
          label={optLabel(o)}
          sub={typeof o === 'object' ? o.sub : undefined}
          color={color}
          selected={sel === k}
          locked={checked}
          result={!checked ? undefined : k === step.ok ? 'right' : sel === k ? 'wrong' : undefined}
          onPress={() => press(k)}
        />
      ))}
      {step.sayWhy &&
        sel >= 0 &&
        (saying ? (
          <AnswerField
            testID="say-why"
            value={why.texts[0]}
            onChange={(t) => why.type(0, t)}
            label={`Say why. ${question}`}
            placeholder="Say why. Only you can read this."
          />
        ) : (
          <TextLink
            testID="say-why-open"
            label="Say why (optional)"
            onPress={() => setSaying(true)}
            size={10}
            color={ss.muted}
          />
        ))}
      {res && !!step.why && (
        <View
          testID="why"
          style={{
            borderRadius: 12 * u,
            backgroundColor: ss.why,
            paddingVertical: 8 * u,
            paddingHorizontal: 10 * u,
          }}
        >
          <Txt size={10} weight={500} lineHeight={13} color={ss.whyInk}>
            {step.why}
          </Txt>
        </View>
      )}
    </View>
  )
}

// ---------------------------------------------------------------- multi

export function MultiView({ step, api, color }: Common & { step: MultiStep }) {
  const u = useDesignScale()
  const [sel, setSel] = useState<number[]>([])
  const { dock, mood, choose, next, toast } = api
  const full = sel.length === step.n
  useEffect(() => {
    dock({ label: 'Continue', ready: full, go: () => full && next() })
  }, [full, dock, next])
  const press = (k: number) => {
    const r = multiToggle(sel, k, step.n)
    if (r.full) return toast(`Just ${step.n} for now`)
    setSel(r.sel)
    choose(
      step.key,
      r.sel.map((j) => step.opts[j]),
    )
    mood(r.sel.length === step.n ? 'excited' : 'happy')
  }
  return (
    <View style={{ gap: 2 * u }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 * u }}>
        {step.opts.map((o, k) => {
          const on = sel.includes(k)
          return (
            <View key={k}>
              {on && (
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 2 * u,
                    bottom: -2 * u,
                    borderRadius: 99,
                    backgroundColor: color,
                  }}
                />
              )}
              <Pressable
                testID={`chip-${k}`}
                onPress={() => press(k)}
                accessibilityRole="checkbox"
                accessibilityLabel={o}
                accessibilityState={{ checked: on }}
                style={{
                  minHeight: 36 * u,
                  justifyContent: 'center',
                  borderWidth: 2 * u,
                  borderRadius: 99,
                  paddingVertical: 7 * u,
                  paddingHorizontal: 12 * u,
                  borderColor: on ? color : ss.hair,
                  backgroundColor: on ? ss.white : ss.field,
                  ...WEB_NO_SELECT,
                }}
              >
                <Txt size={10.5} weight={600} color={ss.ink}>
                  {o}
                </Txt>
              </Pressable>
            </View>
          )
        })}
      </View>
      <Txt
        size={9}
        weight={600}
        color={ss.muted}
        style={{ textAlign: 'center', marginTop: 2 * u }}
        testID="count"
        accessibilityLiveRegion="polite"
      >
        {`${sel.length} of ${step.n} picked`}
      </Txt>
    </View>
  )
}

// ---------------------------------------------------------------- hold to pray

export const AnimatedCircle = Animated.createAnimatedComponent(Circle)
/** Circumference of the ring (r = 50 in a 120 box): the dash length that draws the whole circle. */
export const RING = 2 * Math.PI * 50

export function HoldView({ step, api, color }: Common & { step: HoldStep }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const p = useSharedValue(0)
  const [on, setOn] = useState(false)
  const [heard, setHeard] = useState(false)
  const done = useRef(false)
  // Where the ring was when this hold began, and when: the pure `holdProgress` says how far it got by the time of release.
  const hold = useRef({ from: 0, at: 0 })
  const { dock, say, mood, touch, next } = api
  const go = step.go ?? 'Continue'

  useEffect(() => {
    dock({ label: go, ready: heard, go: () => heard && next() })
  }, [heard, go, dock, next])

  const complete = useCallback(() => {
    if (done.current) return
    done.current = true
    cancelAnimation(p)
    p.set(withTiming(1, { duration: reduce ? 0 : 300 }))
    setOn(false)
    setHeard(true)
    touch()
    feedback('hold-complete')
    say('Amen. He heard you.', 'proud')
  }, [p, reduce, say, touch])

  const start = () => {
    if (done.current) return
    setOn(true)
    mood('sleepy')
    cancelAnimation(p)
    hold.current = { from: p.get(), at: Date.now() }
    p.set(
      withTiming(1, { duration: HOLD_MS * (1 - p.get()), easing: Easing.linear }, (fin) => {
        if (fin) runOnJS(complete)()
      }),
    )
  }
  const stop = () => {
    if (done.current) return
    setOn(false)
    cancelAnimation(p)
    const r = holdRelease(holdProgress(Date.now() - hold.current.at, hold.current.from))
    if (r.reset) {
      p.set(withTiming(0, { duration: 400 }))
      say(r.say!, 'curious')
    }
  }

  const ring = useAnimatedProps(() => ({ strokeDashoffset: RING * (1 - p.get()) }))
  const size = 132 * u
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: size, marginTop: 14 * u }}>
        <Svg
          width={size}
          height={size}
          viewBox="0 0 120 120"
          style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
        >
          <Circle
            cx={60}
            cy={60}
            r={50}
            fill="none"
            stroke={ss.hair}
            strokeWidth={9}
            strokeLinecap="round"
          />
          <AnimatedCircle
            cx={60}
            cy={60}
            r={50}
            fill="none"
            stroke={color}
            strokeWidth={9}
            strokeLinecap="round"
            strokeDasharray={RING}
            animatedProps={ring}
          />
        </Svg>
        <View
          style={{ position: 'absolute', left: 17 * u, top: 17 * u, width: 98 * u, height: 98 * u }}
        >
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 4 * u,
              bottom: -4 * u,
              borderRadius: 98 * u,
              backgroundColor: ss.holdShadow,
            }}
          />
          <Pressable
            testID="hold"
            // With reduce-motion there is no ring to watch: one tap prays.
            onPress={reduce ? complete : undefined}
            onPressIn={reduce ? undefined : start}
            onPressOut={reduce ? undefined : stop}
            accessibilityRole="button"
            accessibilityLabel={reduce ? step.label.replace('Hold', 'Tap') : step.label}
            accessibilityHint={
              reduce ? undefined : 'Press and hold for two and a half seconds, or use Tap instead'
            }
            accessibilityState={{ disabled: heard }}
            style={{
              flex: 1,
              borderRadius: 98 * u,
              backgroundColor: heard ? ss.ok : color,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3 * u,
              transform: [{ scale: on ? 0.94 : 1 }],
              ...WEB_NO_SELECT, // a selection starting under the finger cancels the press on web
            }}
          >
            <Pray size={30 * u} />
            <Txt size={10} weight={700} color={ss.white} style={{ userSelect: 'none' }}>
              {heard ? 'Heard' : reduce ? step.label.replace('Hold', 'Tap') : step.label}
            </Txt>
          </Pressable>
        </View>
      </View>
      {!heard && !reduce && (
        <TextLink
          testID="tap-instead"
          label="Tap instead"
          onPress={complete}
          size={9.5}
          color={ss.muted}
        />
      )}
    </View>
  )
}

// ---------------------------------------------------------------- fill

export function FillView({ step, api }: Common & { step: FillStep }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const parts = useMemo(() => fillText(step.ref, step.blanks).split(/(\{\})/), [step])
  const [vals, setVals] = useState<(string | null)[]>(() => step.blanks.map(() => null))
  const shake = useSharedValue(0)
  const [shaking, setShaking] = useState(-1)
  const { dock, say, touch, next } = api
  const done = !vals.includes(null)
  useEffect(() => {
    dock({ label: 'Continue', ready: done, go: () => done && next() })
  }, [done, dock, next])
  const tap = (w: string) => {
    const r = fillTap(vals, w, step.blanks)
    if (!r) return
    touch()
    if (r.ok) {
      setVals(r.vals)
      if (r.done) say('You know it!', 'excited')
      else api.mood('happy')
    } else {
      setShaking(vals.indexOf(null))
      if (!reduce)
        shake.set(
          withSequence(
            withTiming(-4, { duration: 60 }),
            withTiming(4, { duration: 90 }),
            withTiming(-4, { duration: 90 }),
            withTiming(0, { duration: 60 }),
          ),
        )
      say('Almost. Try another word.', 'thinking')
      feedback('wrong')
    }
  }
  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() * u }] }))
  let blank = -1
  return (
    <View style={{ gap: 6 * u }}>
      <View
        testID="sentence"
        style={{
          borderRadius: 14 * u,
          backgroundColor: ss.cream,
          paddingVertical: 14 * u,
          paddingHorizontal: 13 * u,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
        }}
      >
        {parts.flatMap((part, i) => {
          if (part !== '{}')
            return part
              .split(/(\s+)/)
              .filter(Boolean)
              .map((w, j) => (
                <Txt key={`${i}-${j}`} size={14} weight={400} lineHeight={30} color={ss.creamInk}>
                  {w}
                </Txt>
              ))
          blank++
          const k = blank
          const v = vals[k]
          return [
            <Animated.View
              key={`b${k}`}
              testID={`blank-${k}`}
              accessible
              accessibilityLabel={v ? `Blank ${k + 1}: ${v}` : `Blank ${k + 1}, empty`}
              style={[
                {
                  minWidth: 62 * u,
                  height: 24 * u,
                  marginHorizontal: 2 * u,
                  marginBottom: 3 * u,
                  borderBottomWidth: 3 * u,
                  borderTopLeftRadius: 6 * u,
                  borderTopRightRadius: 6 * u,
                  borderColor: v ? ss.ok : ss.blank,
                  backgroundColor: v ? ss.blankOn : undefined,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                shaking === k && anim,
              ]}
            >
              {!!v && (
                <Txt size={14} weight={700} color={ss.blankInk}>
                  {v}
                </Txt>
              )}
            </Animated.View>,
          ]
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 * u, marginTop: 6 * u }}>
        {step.bank.map((w) => {
          const used = vals.includes(w)
          return (
            <View key={w} style={{ opacity: used ? 0.25 : 1 }}>
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 3 * u,
                  bottom: -3 * u,
                  borderRadius: 11 * u,
                  backgroundColor: ss.wordShadow,
                }}
              />
              <Pressable
                testID={`word-${w}`}
                disabled={used}
                onPress={() => tap(w)}
                accessibilityRole="button"
                accessibilityLabel={w}
                accessibilityState={{ disabled: used }}
                style={{
                  minHeight: 36 * u,
                  justifyContent: 'center',
                  borderRadius: 11 * u,
                  borderWidth: 2 * u,
                  borderColor: ss.hair,
                  backgroundColor: ss.white,
                  paddingVertical: 5 * u,
                  paddingHorizontal: 12 * u,
                  ...WEB_NO_SELECT,
                }}
              >
                <Txt size={11} weight={600} color={ss.ink}>
                  {w}
                </Txt>
              </Pressable>
            </View>
          )
        })}
      </View>
    </View>
  )
}

// ---------------------------------------------------------------- confirm

export function ConfirmView({ step, ctx, api }: Common & { step: ConfirmStep }) {
  const u = useDesignScale()
  const { dock, touch, next, leave } = api
  useEffect(() => {
    dock({
      label: step.go ?? 'Done',
      ready: true,
      go: () => {
        touch()
        next()
      },
      later: step.later ? { label: step.later, onPress: leave } : null,
    })
  }, [step, dock, touch, next, leave])
  const body = step.ref
    ? refVerses(parseRef(step.ref)!)
        .map((v) => v.text)
        .join(' ')
        .replace(/; /g, ';\n')
    : fill(step.body ?? '', ctx)
  return (
    <View
      style={{
        borderRadius: 14 * u,
        backgroundColor: ss.confirm,
        paddingVertical: 16 * u,
        paddingHorizontal: 14 * u,
        minHeight: 120 * u,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Txt
        size={12}
        weight={600}
        lineHeight={17}
        color={ss.confirmInk}
        style={{ textAlign: 'center' }}
      >
        {body}
      </Txt>
      {!!step.note && (
        <Txt
          size={9.5}
          weight={500}
          color={ss.confirmNote}
          style={{ textAlign: 'center', marginTop: 8 * u }}
        >
          {step.note}
        </Txt>
      )}
    </View>
  )
}
