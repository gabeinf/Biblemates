/** The top of the screen: day and time, coins, the chapter or the guide's card, and the road. */
import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { COSTS, PA, type Farm } from '@biblemates/pasture'
import { hudColors as c, hudIcons } from '../../../theme/pasture/hud'
import { ArtImage } from '../parts/ArtImage'
import { Coin } from '../parts/Coin'
import { GUIDE_TOWN, useStage } from '../stage'
import { hour, isNight, mark, setUi, travel, useUi } from '../store'
import type { GuideStep } from '../story/guide'
import { Label } from './shared'
import { CHAPTERS, clockText } from './rail'

const TIME_MS = 5000

export function DayChip({ farm: f, focused }: { farm: Farm; focused: boolean }) {
  const { u, top } = useStage()
  const [h, setH] = useState(hour)
  useEffect(() => {
    if (!focused) return
    const read = () => setH(hour())
    read()
    const t = setInterval(read, TIME_MS)
    return () => clearInterval(t)
  }, [focused, f])
  const day = f.st.barn ? `${f.seasonName()} ${f.dayOfSeason()}` : `Day ${f.st.day}`
  const icon = isNight(h) ? hudIcons.moon : f.st.barn ? PA.sIc(f.sea(), 15) : hudIcons.sun
  useEffect(() => mark('day', { x: 10, y: 14 + top, w: 142, h: 26 }), [top])
  return (
    <View
      accessible
      accessibilityLabel={`${day}, ${clockText(h)}`}
      style={[chip(u), { left: 10 * u, top: (14 + top) * u }]}
    >
      <ArtImage svg={icon} size={15} />
      <Label size={11.5}>{day}</Label>
      <Label size={11.5} color={c.time}>
        {clockText(h)}
      </Label>
    </View>
  )
}

const chip = (u: number) =>
  ({
    position: 'absolute',
    height: 26 * u,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5 * u,
    paddingLeft: 7 * u,
    paddingRight: 11 * u,
    borderRadius: 99,
    backgroundColor: c.white,
    boxShadow: `0 ${2 * u}px 0 ${c.chipShade}`,
  }) as const

const COUNT_STEPS = 10

/** Counts from the old number to the new one and bumps when coins come in. */
export function Coins({ value }: { value: number }) {
  const { u, top } = useStage()
  const still = useReducedMotion()
  const [shown, setShown] = useState(value)
  const at = useRef(value)
  const scale = useSharedValue(1)
  useEffect(() => mark('coins', { x: 225, y: 14 + top, w: 64, h: 26 }), [top])
  useEffect(() => {
    const from = at.current
    if (from === value) return
    if (value > from && !still)
      scale.value = withSequence(
        withTiming(1.14, { duration: 120 }),
        withTiming(1, { duration: 180 }),
      )
    let i = 0
    const t = setInterval(() => {
      i = still ? COUNT_STEPS : i + 1
      at.current = Math.round(from + ((value - from) * i) / COUNT_STEPS)
      setShown(at.current)
      if (i >= COUNT_STEPS) clearInterval(t)
    }, 40)
    return () => clearInterval(t)
  }, [value, still, scale])
  const bump = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  return (
    <Animated.View
      accessible
      accessibilityLabel={`${value} coins`}
      style={[chip(u), { right: 10 * u, top: (14 + top) * u }, bump]}
    >
      <Coin size={18} />
      <Label size={11.5}>{shown}</Label>
    </Animated.View>
  )
}

export function ChapterBar({ farm: f }: { farm: Farm }) {
  const { u, top } = useStage()
  const goal = f.goal(),
    have = goal ? Math.min(f.st.earned, goal) : 0,
    part = goal ? have / goal : 1,
    name = CHAPTERS[f.st.ch] ?? ''
  useEffect(() => mark('chapter', { x: 10, y: 47 + top, w: 279, h: 26 }), [top])
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Chapter ${f.st.ch}, ${name}${goal ? `, ${have} of ${goal} coins` : ''}. Our story`}
      onPress={() => setUi({ sheet: { k: 'shop', shop: 'story' } })}
      hitSlop={9 * u}
      style={{
        position: 'absolute',
        left: 10 * u,
        right: 10 * u,
        top: (47 + top) * u,
        height: 26 * u,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8 * u,
        paddingHorizontal: 11 * u,
        borderRadius: 99,
        backgroundColor: c.bar,
      }}
    >
      <Label size={10}>{`Ch. ${f.st.ch}`}</Label>
      <Label size={10} weight={600} color={c.barText} lines={1}>
        {name}
      </Label>
      <View
        style={{
          flex: 1,
          height: 7 * u,
          borderRadius: 9 * u,
          backgroundColor: c.barTrack,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            width: `${part * 100}%`,
            height: '100%',
            borderRadius: 9 * u,
            backgroundColor: c.barFill,
          }}
        />
      </View>
      {!!goal && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 * u }}>
          <Coin size={11} />
          <Label size={10}>{`${have}/${goal}`}</Label>
        </View>
      )}
    </Pressable>
  )
}

/** Wood or stone toward the house or the well: fills when it appears, ticks when there is enough. */
function Bar({ k, have, need, delay }: { k: string; have: number; need: number; delay: number }) {
  const { u } = useStage()
  const still = useReducedMotion()
  const part = useSharedValue(0),
    pop = useSharedValue(1)
  const first = useRef(true)
  const done = have >= need
  useEffect(() => {
    const to = Math.min(1, have / need),
      fills = withTiming(to, { duration: first.current ? 650 : 250 })
    part.value = still ? to : first.current ? withDelay(delay, fills) : fills
  }, [have, need, delay, still, part])
  useEffect(() => {
    // not for what was already there when the card appeared
    if (done && !first.current && !still)
      pop.value = withSequence(
        withTiming(1.09, { duration: 200 }),
        withTiming(1, { duration: 400 }),
      )
    first.current = false
  }, [done, still, pop])
  const fill = useAnimatedStyle(() => ({ width: `${part.value * 100}%` }))
  const popped = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }))
  return (
    <Animated.View
      style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 * u }, popped]}
    >
      <ArtImage svg={PA.mat(k, 17)} size={17} />
      <View
        style={{
          flex: 1,
          height: 7 * u,
          borderRadius: 7 * u,
          backgroundColor: c.matTrack,
          overflow: 'hidden',
        }}
      >
        <Animated.View
          style={[{ height: '100%', backgroundColor: done ? c.matDone : c.barFill }, fill]}
        />
      </View>
      <Label size={10} weight={800} color={c.guideText}>{`${have}/${need}`}</Label>
      {done && <ArtImage svg={hudIcons.tick} size={13} />}
    </Animated.View>
  )
}

export function GuideCard({ farm: f, step }: { farm: Farm; step: GuideStep }) {
  const { u, top } = useStage()
  const tall = !!step.mat
  // the wait for dawn is written in minutes
  const [, again] = useState(0)
  useEffect(() => {
    if (!step.note) return
    const t = setInterval(() => again((n) => n + 1), TIME_MS)
    return () => clearInterval(t)
  }, [step.note])
  const pill = step.of > 1 ? `${Math.min(step.have, step.of)}/${step.of}` : step.note?.()
  const costs = step.mat ? COSTS[step.mat] : null
  useEffect(() => mark('chapter', { x: 10, y: 47 + top, w: 279, h: tall ? 76 : 50 }), [top, tall])
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        step.t,
        step.s,
        costs
          ? `wood ${f.st.mat.wood ?? 0} of ${costs[0]}, stone ${f.st.mat.stone ?? 0} of ${costs[1]}`
          : pill,
      ]
        .filter(Boolean)
        .map((x) => String(x).replace(/\.$/, ''))
        .join('. ')}
      onPress={step.tap}
      style={{
        position: 'absolute',
        left: 10 * u,
        right: 10 * u,
        top: (47 + top) * u,
        minHeight: (tall ? 76 : 50) * u,
        justifyContent: 'center',
        gap: 6 * u,
        paddingLeft: 7 * u,
        paddingRight: 11 * u,
        borderRadius: 17 * u,
        backgroundColor: c.white,
        boxShadow: `0 ${3 * u}px 0 ${c.sayEdge}`,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 * u }}>
        <View
          style={{
            width: 37 * u,
            height: 37 * u,
            borderRadius: 12 * u,
            backgroundColor: c.guideIcon,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ArtImage svg={step.icon} size={27} />
        </View>
        <View style={{ flex: 1 }}>
          <Label size={12.5} line={15}>
            {step.t}
          </Label>
          <Label size={10} weight={600} line={12.5} color={c.guideText}>
            {step.s}
          </Label>
        </View>
        {!!pill && !tall && (
          <View
            style={{
              minWidth: 44 * u,
              height: 28 * u,
              paddingHorizontal: 9 * u,
              borderRadius: 99,
              backgroundColor: c.guidePill,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Label size={11.5} weight={800} color={c.guidePillText}>
              {pill}
            </Label>
          </View>
        )}
      </View>
      {costs && (
        <View style={{ flexDirection: 'row', gap: 12 * u, paddingHorizontal: 3 * u }}>
          {(['wood', 'stone'] as const).map((k, i) => (
            <Bar key={k} k={k} have={f.st.mat[k] ?? 0} need={costs[i]!} delay={500 + i * 350} />
          ))}
        </View>
      )}
    </Pressable>
  )
}

/** To town from the farm, home from the town, once the road is open. */
export function Travel({ farm: f, guide }: { farm: Farm; guide: boolean }) {
  const { u, top } = useStage()
  const home = useUi((s) => s.place) === 'town'
  const y = (guide ? 104 : 79) + top
  const open = f.st.g >= GUIDE_TOWN
  useEffect(() => {
    if (open) mark('travel', { x: home ? 221 : 10, y, w: 68, h: 30 })
  }, [home, y, open])
  if (!open) return null
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', top: y * u, [home ? 'right' : 'left']: 10 * u }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={home ? 'Go home' : 'Go to town'}
        onPress={() => travel(home ? 'farm' : 'town')}
        hitSlop={8 * u}
        style={{
          height: 30 * u,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6 * u,
          paddingHorizontal: 12 * u,
          borderRadius: 99,
          backgroundColor: c.white,
          boxShadow: `0 ${2 * u}px 0 ${c.travelShade}`,
        }}
      >
        {!home && <ArtImage svg={hudIcons.town} />}
        <Label size={11}>{home ? 'Home' : 'Town'}</Label>
        {home && <ArtImage svg={hudIcons.home} />}
      </Pressable>
    </View>
  )
}
