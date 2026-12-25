import { useEffect, useRef, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { BN, COSTS, GY, PA, TH, TW, WL } from '@biblemates/pasture'
import { barFill } from '../../../lib/bar-fill'
import { ARROW, HAMMER, HOE, sheetColors as c, TICK } from '../../../theme/pasture/sheets'
import { ArtImage } from '../parts/ArtImage'
import { BigButton } from '../parts/BigButton'
import { Sheet } from '../parts/Sheet'
import { camStart, useStage } from '../stage'
import { camera, close, farm, glide, lock, run, setUi, useFarm, type Beat } from '../store'
import { Art, Heading, T } from './common'
import { building, rise, shake } from './raise'

type What = 'barn' | 'well'
const HAMMERING_MS = 1900
const STANDING_MS = 1500

const beats = (what: What): Beat[] =>
  what === 'barn'
    ? [
        {
          t: 'Would you look at that. She stands straighter than I do. And she is yours.',
          happy: true,
        },
        {
          t: 'Found these under the floorboards: my old hoe, and six wheat seeds, still dry. I was saving them for the right hands.',
          gifts: { art: [HOE, PA.packet('wheat', 28)], text: '× 6' },
        },
        { t: 'And look who saw the light on. The first sheep home in three summers.', happy: true },
        {
          t: 'You have worked hard. Work uses energy: that is the bar under your tool. Food gives some back, and a night’s sleep gives it all back. Here, have my bread.',
          gifts: { art: [PA.bread(34), PA.bolt(12)], text: 'Energy full' },
          go: 'Thank you!',
        },
      ]
    : [
        { t: 'Hear that? Water. I had forgotten the sound of it.', happy: true },
        {
          t: 'Take the can. Hold it and tap the well to fill it. There is one can of water each morning, and one more for every Today goal you finish.',
          gifts: { art: [PA.can(5, 8, 46)] },
          go: 'Thank you!',
        },
      ]

/** Paid and built in one step at the end, so leaving halfway costs nothing. */
function finish(what: What) {
  building.value = ''
  run((f) => {
    if (!f.startRebuild(what)) return false
    f.finishRebuild(what)
  })
}

/** Rebuild the house (barn) or the well. */
export function RebuildSheet({ open, what }: { open: boolean; what: What }) {
  const { u } = useStage()
  const { fontScale } = useWindowDimensions()
  const still = useReducedMotion()
  const mat = useFarm().st.mat
  const [wood, stone] = COSTS[what]
  const have = [mat.wood || 0, mat.stone || 0]
  const ok = have[0] >= wood && have[1] >= stone
  const barn = what === 'barn'
  const extra = [
    have[0] > wood && `${have[0] - wood} wood`,
    have[1] > stone && `${have[1] - stone} stone`,
  ]
    .filter(Boolean)
    .join(' and ')
  const [stage, setStage] = useState<'' | 'hammer' | 'wash'>('')
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const busy = useRef(false)

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout)
      if (!busy.current) return
      cancelAnimation(shake)
      shake.value = 0
      rise.value = 1
      building.value = ''
      lock(false)
    },
    [],
  )

  const done = () => {
    busy.current = false
    setStage('')
    // the story first: unlocking with it up keeps anything else from opening over it
    setUi({ scene: { k: 'story', beats: beats(what) } })
    lock(false)
  }
  const drop = () => {
    busy.current = false
    cancelAnimation(shake)
    shake.value = 0
    rise.value = 1
    building.value = ''
    setStage('')
  }
  const raise = () => {
    if (busy.current || !farm().canRebuild(what)) return
    busy.current = true
    // a farm that was loaded again meanwhile may already stand: leave it alone
    const mine = farm()
    const later = (ms: number, fn: () => void) =>
      timers.current.push(setTimeout(() => (farm() === mine ? fn() : drop()), ms))
    lock(true)
    close('sheet')
    glide(camStart('farm'), 400)
    if (still) {
      later(200, () => {
        finish(what)
        later(300, done)
      })
      return
    }
    building.value = barn ? 'home' : 'well'
    shake.value = withRepeat(
      withSequence(
        withTiming(-1.5, { duration: 40 }),
        withTiming(1.5, { duration: 80 }),
        withTiming(0, { duration: 40 }),
      ),
      -1,
    )
    setStage('hammer')
    later(HAMMERING_MS, () => {
      cancelAnimation(shake)
      shake.value = 0
      finish(what)
      building.value = barn ? 'home' : 'well'
      rise.value = 0
      rise.value = withTiming(1, { duration: 700, easing: Easing.bezier(0.34, 1.5, 0.5, 1) })
      setStage('wash')
      later(STANDING_MS, () => {
        building.value = ''
        done()
      })
    })
  }

  return (
    <>
      <Sheet open={open} height={470} label={barn ? 'Rebuild the farmhouse' : 'Fix the well'}>
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            height: 158 * u,
            experimental_backgroundImage: `linear-gradient(${c.buildTop}, ${c.buildLow})`,
          }}
        />
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={
            barn
              ? 'The ruined farmhouse, and how it will look rebuilt'
              : 'The broken well, and how it will look fixed'
          }
          style={{
            marginTop: 26 * u,
            height: 122 * u,
            flexDirection: 'row',
            alignItems: 'flex-end',
            justifyContent: 'center',
            gap: 12 * u,
          }}
        >
          <Art svg={barn ? PA.ruinHouse() : PA.ruinWell()} h={barn ? 104 : 96} />
          <ArtImage svg={ARROW} style={{ marginBottom: 46 * u }} />
          <Art svg={barn ? PA.house(0) : PA.well(1)} h={barn ? 104 : 96} />
        </View>
        <Heading
          top={24}
          title={barn ? 'Rebuild the farmhouse' : 'Fix the well'}
          sub={
            barn
              ? 'A roof, a warm hearth, and a door of your own.'
              : 'Clear water again. Crops only grow on days you water them.'
          }
        />
        {/* larger text takes its room from the gap: the button below does not move */}
        <View
          style={{
            marginTop: (fontScale > 1.05 ? 6 : 26) * u,
            marginHorizontal: 16 * u,
            gap: 8 * u,
          }}
        >
          <Bar name="Wood" svg={PA.mat('wood', 30)} have={have[0]} need={wood} delay={260} />
          <Bar name="Stone" svg={PA.mat('stone', 30)} have={have[1]} need={stone} delay={480} />
          {ok && !!extra && (
            <T line s={11} color={c.good} style={{ textAlign: 'center' }}>
              {`You keep the extra ${extra} for later.`}
            </T>
          )}
        </View>
        <BigButton
          label={ok ? (barn ? 'Rebuild it' : 'Fix it') : 'Keep gathering'}
          disabled={!ok}
          onPress={raise}
          style={{ position: 'absolute', left: 14 * u, right: 14 * u, bottom: 30 * u }}
        />
      </Sheet>
      {stage !== '' && <Works what={what} washing={stage === 'wash'} />}
    </>
  )
}

function Bar({
  name,
  svg,
  have,
  need,
  delay,
}: {
  name: string
  svg: string
  have: number
  need: number
  delay: number
}) {
  const { u } = useStage()
  const still = useReducedMotion()
  const full = have >= need
  const to = Math.min(1, have / need)
  const p = useSharedValue(still ? to : 0)
  const tick = useSharedValue(still && full ? 1 : 0)
  useEffect(() => {
    if (still) {
      p.value = to
      tick.value = full ? 1 : 0
      return
    }
    p.value = withDelay(delay, withTiming(to, { duration: 650, easing: Easing.out(Easing.cubic) }))
    tick.value = full
      ? withDelay(
          delay + 650,
          withTiming(1, { duration: 300, easing: Easing.bezier(0.34, 1.8, 0.5, 1) }),
        )
      : 0
  }, [to, full, still, delay, p, tick])
  const fill = useAnimatedStyle(() => ({
    ...barFill(p.value, 9 * u),
    backgroundColor: interpolateColor(tick.value, [0, 1], [c.trackFill, c.trackDone]),
  }))
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: tick.value }] }))
  return (
    <View
      accessible
      accessibilityLabel={`${name}, ${have} of ${need}${full ? ', enough' : ''}`}
      style={{
        height: 52 * u,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11 * u,
        paddingHorizontal: 13 * u,
        borderRadius: 15 * u,
        backgroundColor: c.row,
      }}
    >
      <Art svg={svg} h={30} />
      <T line s={13} w={700} style={{ width: 44 * u }}>
        {name}
      </T>
      <View
        style={{
          flex: 1,
          height: 9 * u,
          borderRadius: 5 * u,
          overflow: 'hidden',
          backgroundColor: c.track,
          boxShadow: full ? `0 0 0 ${3 * u}px ${c.trackRing}` : undefined,
        }}
      >
        <Animated.View testID="rebuild-fill" style={fill} />
      </View>
      <T s={13} w={700}>{`${have}/${need}`}</T>
      {full && (
        <Animated.View style={pop}>
          <ArtImage svg={TICK} />
        </Animated.View>
      )}
    </View>
  )
}

/** Over the world while it is built: two hammers and dust, then the wash of light. */
function Works({ what, washing }: { what: What; washing: boolean }) {
  const { u } = useStage()
  const barn = what === 'barn'
  const x = (barn ? BN + 1.5 : WL + 0.5) * TW,
    y = GY + TH * 1.2
  const follow = useAnimatedStyle(() => ({
    transform: [{ translateX: -camera.x.value * u }, { translateY: -camera.y.value * u }],
  }))
  const light = useSharedValue(1)
  useEffect(() => {
    if (washing) light.value = withTiming(0, { duration: 1100, easing: Easing.out(Easing.quad) })
  }, [washing, light])
  const wash = useAnimatedStyle(() => ({ opacity: light.value }))
  const spread = barn ? 80 : 36
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="works">
      {washing && (
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.wash }, wash]} />
      )}
      <Animated.View style={[StyleSheet.absoluteFill, follow]}>
        {!washing && (
          <>
            <Hammer x={x - 26} y={y - 14} delay={0} />
            <Hammer x={x + 14} y={y - 30} delay={120} />
          </>
        )}
        {Array.from({ length: 14 }, (_, i) => (
          <Puff
            key={`${washing}${i}`}
            // scattered by the golden ratio while hammering, a ring along the ground once built
            x={x + (washing ? (i - 7) * (barn ? 7 : 4) : (((i * 0.618) % 1) - 0.5) * spread)}
            y={washing ? y + 24 : y + (((i * 0.382) % 1) - 0.5) * 30}
            dx={(((i * 0.77) % 1) - 0.5) * 34}
            dy={-6 - ((i * 0.53) % 1) * 22}
            color={washing ? c.spark : c.dust[i % 3]}
            delay={washing ? 0 : i * 110}
            loop={!washing}
          />
        ))}
      </Animated.View>
    </View>
  )
}

function Hammer({ x, y, delay }: { x: number; y: number; delay: number }) {
  const { u } = useStage()
  const turn = useSharedValue(-35)
  useEffect(() => {
    turn.value = withDelay(
      delay,
      withRepeat(withTiming(28, { duration: 320, easing: Easing.bezier(0.42, 0, 1, 1) }), -1, true),
    )
  }, [turn, delay])
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }))
  return (
    <Animated.View
      style={[{ position: 'absolute', left: x * u, top: y * u, transformOrigin: '20% 90%' }, swing]}
    >
      <ArtImage svg={HAMMER} />
    </Animated.View>
  )
}

function Puff({
  x,
  y,
  dx,
  dy,
  color,
  delay,
  loop,
}: {
  x: number
  y: number
  dx: number
  dy: number
  color: string
  delay: number
  loop: boolean
}) {
  const { u } = useStage()
  const t = useSharedValue(0)
  useEffect(() => {
    const once = withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 450 }))
    t.value = withDelay(delay, loop ? withRepeat(once, -1) : once)
  }, [t, delay, loop])
  const fly = useAnimatedStyle(() => ({
    opacity: t.value === 0 ? 0 : 1 - t.value,
    transform: [
      { translateX: dx * t.value * u },
      { translateY: dy * t.value * u },
      { scale: 1 - 0.6 * t.value },
    ],
  }))
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: x * u,
          top: y * u,
          width: 7 * u,
          height: 7 * u,
          borderRadius: 4 * u,
          backgroundColor: color,
        },
        fly,
      ]}
    />
  )
}
