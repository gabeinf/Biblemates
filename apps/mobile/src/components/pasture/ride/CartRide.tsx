import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import {
  Canvas,
  Circle,
  createPicture,
  Group,
  LinearGradient,
  Picture,
  RadialGradient,
  Rect,
  Skia,
  vec,
} from '@shopify/react-native-skia'
import { drawArt, PA, pose, type Farm } from '@biblemates/pasture'
import { rubik } from '../../../theme/pasture/stage'
import { MOON_SMALL, roadside, sceneColors as c, STRIP } from '../../../theme/pasture/scenes'
import { LambView } from '../../ui/LambView'
import { clip, drawing, still } from '../art'
import { ArtImage } from '../parts/ArtImage'
import { ArtView } from '../parts/ArtView'
import { OutlinedTitle } from '../../ui/OutlinedTitle'
import { useStage } from '../stage'
import { arrive, clock, hour, isNight, setUi, shut, useFarm, type Place } from '../store'
import { skyAt } from '../world/ground/sky'

export const RIDE_MS = 3000
/** A tap skips only after this. */
export const SKIP_AFTER = 1400
const STILL_MS = 900
const WIPE_MS = 480
/** The circle opens from the cart. */
const CENTRE = { x: 150, y: 368 }
const REACH = 520

/** The one useful line on the card. */
export function tipFor(f: Farm, to: Place, h = hour()) {
  if (to === 'town') {
    if (shut(h) && f.st.g >= 99) return 'The shops are closed until 6 AM.'
    const n = f.orders().filter((o) => !o.done).length
    return n
      ? `Hattie has ${n} order${n > 1 ? 's' : ''} waiting at the bakery.`
      : 'All of Hattie’s orders are done for today.'
  }
  const tiles = Object.values(f.st.t)
  const ripe = tiles.filter((t) => t.p && f.ripe(t.p)).length
  if (ripe) return `${ripe} crop${ripe > 1 ? 's are' : ' is'} ready to pick.`
  const dry = tiles.filter((t) => f.thirsty(t)).length
  if (dry) return `${dry} crop${dry > 1 ? 's are' : ' is'} thirsty at home.`
  return 'The lamp is on at home.'
}

/**
 * The cart on its way. It calls `arrive(to)` when it is there, then closes its circle over the place
 * (`there`) and says `onGone`.
 */
export function CartRide({
  to,
  ms = RIDE_MS,
  there,
  onGone,
}: {
  to: Place
  /** How long it is on its way. */
  ms?: number
  there?: boolean
  onGone?: () => void
}) {
  const stage = useStage()
  const { u } = stage
  const reduce = useReducedMotion()
  const farm = useFarm()
  const town = to === 'town'
  const open = useSharedValue(reduce ? REACH : 0)
  const done = useRef(false)
  const since = useRef(0)
  // read once: arriving changes what the line would say
  const trip = useMemo(
    () => ({
      h: hour(),
      tip: tipFor(farm, to),
      season: farm.sea(),
      house: farm.st.ch >= 2,
    }),
    [farm, to],
  )

  const finish = useCallback(() => {
    if (done.current) return
    done.current = true
    arrive(to)
  }, [to])
  useEffect(() => {
    since.current = Date.now()
    open.set(reduce ? REACH : withTiming(REACH, { duration: WIPE_MS, easing: WIPE }))
    const t = setTimeout(finish, reduce ? STILL_MS : ms)
    return () => clearTimeout(t)
  }, [finish, open, reduce, ms])
  // Barnaby is on this cart until its circle has closed
  useEffect(() => {
    setUi({ cart: true })
    return () => setUi({ cart: false })
  }, [])
  useEffect(() => {
    if (!there) return
    done.current = true // it may have ended without this cart: another farm was opened
    if (reduce) return onGone?.()
    open.set(withTiming(0, { duration: WIPE_MS, easing: WIPE }))
    const t = setTimeout(() => onGone?.(), WIPE_MS)
    return () => clearTimeout(t)
  }, [there, reduce, open, onGone])

  const wide = stage.width * u,
    high = stage.height * u,
    cx = CENTRE.x * u,
    cy = CENTRE.y * u
  const hole = useAnimatedStyle(() => {
    const r = open.value * u
    return { left: cx - r, top: cy - r, width: 2 * r, height: 2 * r, borderRadius: r }
  })
  const back = useAnimatedStyle(() => {
    const r = open.value * u
    return { left: r - cx, top: r - cy }
  })
  const label = `${town ? 'Going to town' : 'Going home'}. ${trip.tip} Skip the ride`
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={there ? 'none' : 'auto'}
      // closing its circle, the place behind is the screen reader's again
      accessibilityElementsHidden={there}
      importantForAccessibility={there ? 'no-hide-descendants' : 'auto'}
      testID="ride"
    >
      <Animated.View style={[styles.hole, hole]}>
        <Animated.View style={[{ position: 'absolute', width: wide, height: high }, back]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityViewIsModal={!there}
            onPress={() => Date.now() - since.current >= SKIP_AFTER && finish()}
          >
            <Trip to={to} ms={ms} {...trip} />
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  )
}

/** The cart alone, without Barnaby: he is pulling it already. Its lamp is in front, on the left. */
const MARKER = PA.ride
  .front()
  .replace(
    /viewBox="[^"]*" width="[^"]*" height="[^"]*"/,
    'viewBox="132 36 108 92" width="27" height="23"',
  )

const WIPE = Easing.bezier(0.5, 0, 0.3, 1)

/** The night's `brightness(.84)`. */
const NIGHT = 0.84
/** The same, painted into the drawing: a view filter on iOS greys its whole box. */
const dim = (svg: string) =>
  svg.replace(/#[0-9a-f]{6}(?![0-9a-f])/gi, (hex) =>
    [1, 3, 5].reduce(
      (out, i) =>
        out +
        Math.round(parseInt(hex.slice(i, i + 2), 16) * NIGHT)
          .toString(16)
          .padStart(2, '0'),
      '#',
    ),
  )

/** Everything inside the circle: nothing here takes a touch. */
function Trip({
  to,
  ms,
  h,
  tip,
  season,
  house,
}: {
  to: Place
  ms: number
  h: number
  tip: string
  season: number
  house: boolean
}) {
  const stage = useStage()
  const { u, height } = stage
  const reduce = useReducedMotion()
  const town = to === 'town'
  const night = isNight(h)
  const flip = town ? 1 : -1
  const top = stage.top * 0.6
  const card = Math.min(476, height - 118)

  const bounce = useSharedValue(0)
  // the bakery is on the left, home on the right
  const along = useSharedValue(town ? 1 : 0)
  useEffect(() => {
    if (reduce) return
    bounce.value = withRepeat(
      withSequence(withTiming(-2, { duration: 250 }), withTiming(0, { duration: 250 })),
      -1,
    )
    along.value = withTiming(town ? 0 : 1, {
      duration: ms,
      easing: Easing.bezier(0.45, 0, 0.4, 1),
    })
  }, [reduce, bounce, along, town, ms])
  const sheep = useAnimatedStyle(() => ({ transform: [{ translateY: bounce.value * u }] }))
  const marker = useAnimatedStyle(() => ({
    transform: [{ translateX: (52 + along.value * 151 - 13) * u }],
  }))

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Scenery h={h} season={season} town={town} night={night} />
      <View
        style={{
          position: 'absolute',
          left: 30 * u,
          top: 273 * u,
          width: 240 * u,
          height: 144 * u,
          transform: [{ scaleX: flip }],
        }}
      >
        <Animated.View style={[{ position: 'absolute', left: 135 * u, top: 8 * u }, sheep]}>
          <LambView
            view="front"
            look="mine"
            size={104 * u}
            mood={town ? 'happy' : undefined}
            shade={night ? 1 - NIGHT : 0}
          />
        </Animated.View>
        <ArtView
          svg={night ? dim(PA.ride.front()) : PA.ride.front()}
          clip="ride/front"
          width={240}
          height={144}
          style={{ position: 'absolute', left: 0, top: 0 }}
        />
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: (113 + top) * u }}>
        <OutlinedTitle size={30} style={{ alignSelf: 'center' }}>
          {town ? 'OFF TO TOWN' : 'HEADING HOME'}
        </OutlinedTitle>
      </View>
      <View
        style={{
          position: 'absolute',
          left: 22 * u,
          right: 22 * u,
          top: card * u,
          height: 82 * u,
          borderRadius: 20 * u,
          backgroundColor: c.card,
          boxShadow: `0 ${4 * u}px 0 ${c.cardEdge}`,
        }}
      >
        <ArtImage
          svg={PA.front('bakery')}
          size={38}
          style={{ position: 'absolute', left: 14 * u, top: 5 * u }}
        />
        <ArtImage
          svg={PA.house(house)}
          size={38}
          style={{ position: 'absolute', right: 14 * u, top: 7 * u }}
        />
        {/* iOS draws no one-sided dotted border */}
        <View
          style={{
            position: 'absolute',
            left: 62 * u,
            right: 62 * u,
            top: 27 * u,
            flexDirection: 'row',
            justifyContent: 'space-between',
          }}
        >
          {Array.from({ length: 22 }, (_, i) => (
            <View
              key={i}
              style={{ width: 3 * u, height: 3 * u, borderRadius: 2 * u, backgroundColor: c.dots }}
            />
          ))}
        </View>
        <Animated.View
          testID="ride-marker"
          style={[{ position: 'absolute', left: 0, top: 15 * u }, marker]}
        >
          <ArtImage svg={MARKER} size={27} style={{ transform: [{ scaleX: flip }] }} />
        </Animated.View>
        <Text
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            position: 'absolute',
            left: 12 * u,
            right: 12 * u,
            top: 53 * u,
            textAlign: 'center',
            fontFamily: rubik[600],
            fontSize: 11 * u,
            color: c.tip,
          }}
        >
          {tip}
        </Text>
      </View>
    </View>
  )
}

/** Sky, the strips going by and the back of the cart, on one canvas. */
function Scenery({
  h,
  season,
  town,
  night,
}: {
  h: number
  season: number
  town: boolean
  night: boolean
}) {
  const { u, height } = useStage()
  const sky = useMemo(() => skyAt(h), [h])
  const art = useMemo(() => {
    const strips = roadside(season).map((s) => ({ ...s, picture: still(s.svg) }))
    return { strips, moon: still(MOON_SMALL), back: drawing(PA.ride.back()) }
  }, [season])
  const [far, ...near] = art.strips
  // the art's own box starts 14 above the rig
  const lit = useMemo(() => {
    if (!night) return undefined
    const paint = Skia.Paint()
    paint.setColorFilter(
      Skia.ColorFilter.MakeMatrix([
        NIGHT,
        0,
        0,
        0,
        0,
        0,
        NIGHT,
        0,
        0,
        0,
        0,
        0,
        NIGHT,
        0,
        0,
        0,
        0,
        0,
        1,
        0,
      ]),
    )
    return paint
  }, [night])
  const motion = clip('ride/back')
  const cart = useDerivedValue(() => {
    const ms = clock.value
    return createPicture((canvas) => {
      'worklet'
      canvas.translate(30, 273)
      if (!town) {
        canvas.translate(240, 0)
        canvas.scale(-1, 1)
      }
      if (lit) canvas.saveLayer(lit)
      drawArt(Skia, canvas, art.back, pose(motion, ms))
      if (lit) canvas.restore()
    })
  })
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Group transform={[{ scale: u }]}>
        <Rect x={0} y={0} width={299} height={height}>
          <LinearGradient start={vec(0, 0)} end={vec(0, 270)} colors={[sky.top, sky.low]} />
        </Rect>
        {night ? (
          <>
            <Group transform={[{ translateX: 227 }, { translateY: 178 }]}>
              <Picture picture={art.moon} />
            </Group>
            {STARS.map((s) => (
              <Rect key={s.x} x={s.x} y={s.y} width={2} height={2} color={c.star} opacity={s.a} />
            ))}
          </>
        ) : (
          <>
            <Circle cx={235} cy={208} r={29} color={c.sunGlow} />
            <Circle cx={235} cy={208} r={18} color={c.sun} />
          </>
        )}
        <Strip {...far} town={town} />
        <Rect x={0} y={330} width={299} height={Math.max(317, height - 330)}>
          <LinearGradient start={vec(0, 330)} end={vec(0, 647)} colors={[c.grassTop, c.grassLow]} />
        </Rect>
        {near.map((s) => (
          <Strip key={s.y} {...s} town={town} />
        ))}
        <Rect x={0} y={0} width={299} height={height} color={sky.tint} blendMode="multiply" />
        {sky.glow > 0.3 && (
          <Rect
            x={town ? 100 : 40}
            y={240}
            width={160}
            height={160}
            opacity={Math.min(1, sky.glow)}
            blendMode="screen"
          >
            <RadialGradient
              c={vec(town ? 180 : 120, 320)}
              r={80}
              colors={c.lamp}
              positions={[0, 0.4, 0.7]}
            />
          </Rect>
        )}
        <Picture picture={cart} />
      </Group>
    </Canvas>
  )
}

const STARS = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 83) % 299,
  y: (i * 47) % 240,
  a: 0.4 + (i % 3) * 0.25,
}))

/** Where a strip is at `ms` on the clock. The cart goes left to town, so what it passes moves right; and the other way home. */
export const stripAt = (now: number, ms: number, town: boolean) => {
  'worklet'
  const k = (now % ms) / ms
  return -STRIP * (town ? 1 - k : k)
}
/** Drawn twice end to end. */
function Strip({
  picture,
  y,
  ms,
  town,
}: {
  picture: ReturnType<typeof still>
  y: number
  ms: number
  town: boolean
}) {
  const at = useDerivedValue(() => [
    { translateX: stripAt(clock.value, ms, town) },
    { translateY: y },
  ])
  return (
    <Group transform={at}>
      <Picture picture={picture} />
      <Group transform={[{ translateX: STRIP }]}>
        <Picture picture={picture} />
      </Group>
    </Group>
  )
}

const styles = StyleSheet.create({ hole: { position: 'absolute', overflow: 'hidden' } })
