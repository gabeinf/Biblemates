/** What both rooms share: the circle wipe, the backdrop, dusk light, the way out and the card at the bottom. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import {
  BlendMode,
  Canvas,
  Picture,
  Skia,
  TileMode,
  type SkCanvas,
  type SkPicture,
} from '@shopify/react-native-skia'
import { PA } from '@biblemates/pasture'
import { VERSE_FONT } from '../../../theme/pasture/story'
import { BACK_ICON, roomColors as rc } from '../../../theme/pasture/rooms'
import { rubik } from '../../../theme/pasture/stage'
import { still } from '../art'
import { ArtImage } from '../parts/ArtImage'
import { BigButton } from '../parts/BigButton'
import { OutlinedTitle } from '../../ui/OutlinedTitle'
import { announce } from '../sheets/common'
import { useStage } from '../stage'
import { close, farm, hour, setUi, ui, useUi } from '../store'
import { skyAt } from '../world/ground/sky'

const IN_MS = 480
const OUT_MS = 380

export type Point = [number, number]

/** The season, the light, and the sky in the windows. They follow the clock: a phone left in the house overnight wakes to the morning. */
export function useRoomLight() {
  const dim = useUi((s) => s.dim)
  return useMemo(() => {
    const sky = skyAt(hour())
    return {
      sea: farm().sea(),
      night: dim === 'night',
      dusk: dim !== 'day',
      sky: { top: sky.top, bot: sky.low },
    }
  }, [dim])
}

/** The walls and floor, `top` design px down, on grass that runs to the foot of any phone. */
export function useBackdrop(
  o: Omit<Parameters<typeof PA.inside>[0], 's'>,
  light: ReturnType<typeof useRoomLight>,
) {
  const draw = () => ({
    light,
    svg: PA.inside({ ...o, sea: light.sea, s: light.sky, night: light.night ? 1 : 0 }) as string,
  })
  const [drawn, setDrawn] = useState(draw)
  if (drawn.light !== light) setDrawn(draw())
  const { svg } = drawn
  const { top, height } = useStage()
  const room = still(svg)
  const [grass, foot, path] = [rc.grass[light.sea], rc.foot[light.sea], rc.path]
  return (c: SkCanvas) => {
    'worklet'
    const p = Skia.Paint()
    p.setColor(Skia.Color(grass))
    c.drawRect(Skia.XYWHRect(0, 0, 299, height), p)
    p.setColor(Skia.Color(foot))
    c.drawRect(Skia.XYWHRect(0, top + 600, 299, height), p)
    p.setColor(Skia.Color(path))
    c.drawRect(Skia.XYWHRect(113, top + 600, 71, height), p)
    c.save()
    c.translate(0, top)
    c.drawPicture(room)
    c.restore()
  }
}

/** Night multiplied over the room, then the lamp glow breathing. `t` is the clock. */
export function drawDusk(
  c: SkCanvas,
  dark: number,
  glow: number,
  top: number,
  height: number,
  t: number,
) {
  'worklet'
  if (dark) {
    const p = Skia.Paint()
    p.setColor(Skia.Color(rc.dusk))
    p.setAlphaf(dark)
    p.setBlendMode(BlendMode.Multiply)
    c.drawRect(Skia.XYWHRect(0, 0, 299, height), p)
  }
  if (!glow) return
  const k = (t % 6800) / 3400,
    breath = (1 - Math.cos(Math.PI * k)) / 2,
    p = Skia.Paint()
  p.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: 0, y: 0 },
      // farthest corner of a unit box, as the design's gradient
      Math.SQRT2,
      rc.glow.map((v) => Skia.Color(v)),
      [0, 0.38, 0.7],
      TileMode.Clamp,
    ),
  )
  p.setAlphaf(glow * (1 - 0.18 * breath))
  p.setBlendMode(BlendMode.Screen)
  c.save()
  c.translate(148, top + 190)
  c.scale(180 * (1 + 0.03 * breath), 170 * (1 + 0.03 * breath))
  c.drawCircle(0, 0, 1, p)
  c.restore()
}

export type Card = {
  id: number
  text: string
  title?: string
  verse?: string
  refText?: string
  eat?: () => void
}

/**
 * `from`: the design point the wipe grows out of and shrinks back into. `door`: top of the way out at the foot of the room.
 * The room's buttons go in `children`, over its one canvas.
 */
export function Room({
  title,
  from,
  door,
  picture,
  card,
  children,
}: {
  title: string
  from: Point
  door: number
  picture: SharedValue<SkPicture>
  card: Card
  children: ReactNode
}) {
  const { u, top, height } = useStage()
  const reduce = useReducedMotion()
  const covered = useUi((s) => !!s.sheet || !!s.scene)
  const line = useUi((s) => s.line)
  const W = 299 * u,
    H = height * u,
    [ax, ay] = [from[0] * u, (from[1] + top) * u],
    [bx, by] = [150 * u, (330 + top) * u],
    R = Math.hypot(Math.max(bx, W - bx), Math.max(by, H - by))
  const open = useSharedValue(reduce ? 1 : 0)
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    open.set(withTiming(1, { duration: IN_MS, easing: Easing.bezier(0.4, 0, 0.2, 1) }))
    return () => clearTimeout(leaving.current)
  }, [open])
  const hole = useAnimatedStyle(() => {
    const r = open.value * R,
      x = ax + (bx - ax) * open.value,
      y = ay + (by - ay) * open.value
    return { left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: r }
  })
  const held = useAnimatedStyle(() => ({
    left: open.value * R - (ax + (bx - ax) * open.value),
    top: open.value * R - (ay + (by - ay) * open.value),
  }))
  const leave = () => {
    if (leaving.current !== undefined || ui().way) return
    if (reduce) return close('room')
    open.set(withTiming(0, { duration: OUT_MS, easing: Easing.bezier(0.5, 0, 0.3, 1) }))
    leaving.current = setTimeout(() => close('room'), OUT_MS)
  }

  // a thing's words replace whatever message was up
  useEffect(() => setUi({ line: null }), [card.id])
  const said = [card.title, card.text, card.verse, card.refText].filter(Boolean).join('. ')
  const heard = useRef(card.id)
  useEffect(() => {
    // the screen reader finds the greeting by itself
    if (heard.current !== card.id) announce(said)
    heard.current = card.id
  }, [card.id, said])
  // a tap on a tall card puts it away: on a short phone it covers the things under it
  const [away, setAway] = useState(-1)

  return (
    <View
      style={StyleSheet.absoluteFill}
      accessibilityViewIsModal={!covered}
      accessibilityElementsHidden={covered}
      importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
      onAccessibilityEscape={leave}
    >
      <Animated.View style={[{ position: 'absolute', overflow: 'hidden' }, hole]}>
        <Animated.View style={[{ position: 'absolute', width: W, height: H }, held]}>
          <Canvas style={StyleSheet.absoluteFill}>
            <Picture picture={picture} />
          </Canvas>
          {children}
          <Pressable
            onPress={leave}
            accessibilityRole="button"
            accessibilityLabel="Go outside"
            style={{
              position: 'absolute',
              left: 112 * u,
              top: (door + top) * u,
              width: 75 * u,
              height: 60 * u,
            }}
          />
          <Pressable
            onPress={leave}
            accessibilityRole="button"
            accessibilityLabel="Outside"
            hitSlop={8 * u}
            style={{
              position: 'absolute',
              left: 10 * u,
              top: (14 + top) * u,
              height: 32 * u,
              paddingLeft: 10 * u,
              paddingRight: 13 * u,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6 * u,
              borderRadius: 16 * u,
              backgroundColor: rc.white,
              boxShadow: `0 ${2 * u}px 0 ${rc.shadow}`,
            }}
          >
            <ArtImage svg={BACK_ICON} />
            <Text
              maxFontSizeMultiplier={1.2}
              style={{ fontFamily: rubik[700], fontSize: 12 * u, color: rc.pill }}
            >
              Outside
            </Text>
          </Pressable>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: (55 + top) * u,
              alignItems: 'center',
            }}
          >
            <OutlinedTitle size={27}>{title}</OutlinedTitle>
          </View>
          {(away !== card.id || !!line) && (
            <Animated.View
              key={card.id}
              entering={card.id ? FadeInDown.duration(320) : undefined}
              accessibilityLiveRegion="polite"
              style={{
                position: 'absolute',
                left: 12 * u,
                right: 12 * u,
                bottom: 24 * u,
                minHeight: 58 * u,
                justifyContent: 'center',
                paddingHorizontal: 16 * u,
                paddingVertical: 12 * u,
                borderRadius: 19 * u,
                backgroundColor: rc.card,
                boxShadow: `0 ${4 * u}px 0 ${rc.shadow}`,
              }}
            >
              <Pressable accessible={false} disabled={!card.title} onPress={() => setAway(card.id)}>
                <Words card={line ? { id: card.id, text: line.text } : card} />
              </Pressable>
            </Animated.View>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  )
}

/** A thing's name, line and verse, or one quiet line in the middle. */
function Words({ card }: { card: Card }) {
  const { u } = useStage()
  const base = {
    fontFamily: rubik[600],
    fontSize: 12.5 * u,
    lineHeight: 17 * u,
    color: card.title ? rc.text : rc.soft,
    textAlign: card.title ? ('left' as const) : ('center' as const),
  }
  const words = { maxFontSizeMultiplier: 1.2 }
  if (!card.title)
    return (
      <Text {...words} style={base}>
        {card.text}
      </Text>
    )
  return (
    <>
      <View accessible>
        <Text
          {...words}
          style={[base, { fontFamily: rubik[800], fontSize: 14 * u, lineHeight: 19 * u }]}
        >
          {card.title}
        </Text>
        <Text {...words} style={base}>
          {card.text}
        </Text>
        <View
          style={{
            marginTop: 7 * u,
            paddingTop: 7 * u,
            borderTopWidth: 1.5 * u,
            borderTopColor: rc.rule,
          }}
        >
          <Text {...words} style={[base, { fontFamily: VERSE_FONT }]}>
            {`“${card.verse}”`}
          </Text>
          <Text
            {...words}
            style={[
              base,
              { marginTop: 2 * u, fontFamily: rubik[700], fontSize: 10 * u, color: rc.ref },
            ]}
          >
            {card.refText}
          </Text>
        </View>
      </View>
      {card.eat && (
        <BigButton label="Sit and eat" onPress={card.eat} style={{ marginTop: 10 * u }} />
      )}
    </>
  )
}
