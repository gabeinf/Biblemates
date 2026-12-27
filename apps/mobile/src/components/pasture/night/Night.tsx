import { useEffect, useMemo, useState } from 'react'
import { StyleSheet } from 'react-native'
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { createPicture, Group, Picture, Skia } from '@shopify/react-native-skia'
import { bezier, BN, BX, drawArt, PA, pose, TW } from '@biblemates/pasture'
import { sceneColors as sc } from '../../../theme/pasture/scenes'
import { clip, drawing } from '../art'
import { camStart, Z, type Stage } from '../stage'
import {
  camera,
  clock,
  endScene,
  farm,
  farmDay,
  glide,
  hour,
  light,
  run,
  say,
  setUi,
  sweep,
  ui,
  useUi,
} from '../store'
import { park } from '../world/animals/herd'
import { goodDay } from './GoodMorning'

export const NIGHT_MS = 6000
/** Fewer hours than this pass in less time. */
const FULL_HOURS = 6
/** Reduced motion: into the dark, and out of it again. */
export const FADE_MS = 500

const loaded = () => Object.values(farm().st.box).some((n) => n > 0)
/** How far the sky is at `k` of the time, both 0 to 1: one easing, fastest in the middle. */
export const along = (k: number) => {
  'worklet'
  return (1 - Math.cos(Math.PI * Math.min(1, k))) / 2
}
/** When it has come that far: the other way round. */
const timeOf = (part: number) => Math.acos(1 - 2 * Math.max(0, Math.min(1, part))) / Math.PI

/** Moves `light` from the hour the player last saw to now, turns the farm at the dawn it passes, then ends. */
export function Night() {
  const reduce = useReducedMotion()
  const [{ from, hours, turnAt, ms }] = useState(() => {
    const way = sweep(),
      hours = way.to - way.from,
      // the cart needs the whole night
      ms = loaded() ? NIGHT_MS : NIGHT_MS * Math.max(0.25, Math.min(1, hours / FULL_HOURS))
    return { from: way.from, hours, ms, turnAt: ms * timeOf((way.dawn - way.from) / hours) }
  })
  const dark = useSharedValue(0)
  /** The first frame's time. `timeSinceFirstFrame` would begin again with every render. */
  const began = useSharedValue(-1)

  useFrameCallback(({ timestamp }) => {
    'worklet'
    if (reduce) return
    if (began.value < 0) began.value = timestamp
    light.value = (from + hours * along((timestamp - began.value) / ms)) % 24
  })

  useEffect(() => {
    // only if this dawn is still to come: a night seen twice must not turn the farm twice
    const turn = () => {
      if (farm().st.fd < farmDay()) run((f) => f.turn())
    }
    const end = () => {
      turn()
      endScene()
      if (ui().scene) return
      const st = farm().st
      say(morningLine(st))
    }
    const fade = (to: number) => {
      dark.value = withTiming(to, { duration: FADE_MS, reduceMotion: ReduceMotion.Never })
    }
    glide(camStart('farm'), 500)
    if (reduce) fade(1)
    const timers = reduce
      ? [
          setTimeout(() => {
            turn()
            light.value = hour()
            fade(0)
          }, FADE_MS),
          setTimeout(end, FADE_MS * 2),
        ]
      : [setTimeout(turn, turnAt), setTimeout(end, ms + 100)]
    return () => timers.forEach(clearTimeout)
  }, [reduce, dark, turnAt, ms])

  const shade = useAnimatedStyle(() => ({ opacity: dark.value }))
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { backgroundColor: sc.dark }, shade]}
      accessible
      accessibilityViewIsModal
      accessibilityLabel="The night is passing on the farm"
    />
  )
}

function morningLine(st: ReturnType<typeof farm>['st']) {
  const hi = goodDay()
  const raising = st.bl.find((b) => !b.done)
  if (raising) {
    const left = 3 - raising.d
    return `${hi}! ${raising.d === 1 ? 'The frame is up' : 'The walls are up'}. Noa will be done ${left === 1 ? 'tomorrow' : `in ${left} days`}.`
  }
  return st.wellok ? `${hi}! There is a can of water in the well.` : `${hi}!`
}

/** The cart leaving with the box and coming back with coins, in Skia. */
export function NightLayer(_: { stage: Stage }) {
  const night = useUi((s) => s.scene?.k === 'night')
  const test = useUi((s) => s.test)
  return night ? <Haul key={test} /> : null
}

const OUT = { at: 216, ms: 2300 }
const BACK = { at: 3348, ms: 1900, fade: 400, wait: 300 }
/** Where the cart waits: by the house. */
const HOME = BN * TW - 70
const WIDTH = 62
const TOP = 226
const GONE = BACK.at + BACK.ms + BACK.wait + BACK.fade

function Haul() {
  const reduce = useReducedMotion()
  const from = useSharedValue(clock.value)
  // only a box with something in it is hauled
  const full = useMemo(() => loaded(), [])
  const art = useMemo(() => [drawing(PA.cart()), drawing(PA.cart(1))], [])
  const out = clip('cart/crops'),
    back = clip('cart/coins')
  useEffect(() => {
    from.value = clock.value
    if (!full || reduce) return
    setUi({ cart: true })
    const home = () => {
      if (!ui().cart) return
      park((BX - 1) * TW + WIDTH, TOP + (WIDTH * art[1].h) / art[1].w)
      setUi({ cart: false })
    }
    const t = setTimeout(home, GONE)
    return () => {
      clearTimeout(t)
      home()
    }
  }, [from, full, reduce, art])
  const picture = useDerivedValue(() => {
    const now = clock.value,
      t = now - from.value,
      view = camera.x.value
    return createPicture((c) => {
      'worklet'
      if (!full || reduce || view < 0) return
      const draw = (i: number, x: number, mirror: boolean, alpha: number) => {
        const a = art[i],
          k = WIDTH / a.w
        c.save()
        c.translate(x, TOP)
        if (mirror) {
          c.translate(WIDTH, 0)
          c.scale(-1, 1)
        }
        c.scale(k, k)
        if (alpha < 1) {
          const paint = Skia.Paint()
          paint.setAlphaf(alpha)
          c.saveLayer(paint)
        }
        drawArt(Skia, c, a, pose(i ? back : out, now))
        if (alpha < 1) c.restore()
        c.restore()
      }
      const gone = t - OUT.at
      if (gone >= 0 && gone < OUT.ms) {
        const e = bezier(0.5, 0, 0.8, 1, gone / OUT.ms)
        draw(0, BX * TW + (HOME - BX * TW) * e, false, 1)
      }
      const home = t - BACK.at
      if (home >= 0 && t < GONE) {
        const e = bezier(0.2, 0, 0.4, 1, Math.min(1, home / BACK.ms))
        draw(
          1,
          HOME + ((BX - 1) * TW - HOME) * e,
          true,
          1 - Math.max(0, (home - BACK.ms - BACK.wait) / BACK.fade),
        )
      }
    })
  })
  return (
    <Group zIndex={Z.fx}>
      <Picture picture={picture} />
    </Group>
  )
}
