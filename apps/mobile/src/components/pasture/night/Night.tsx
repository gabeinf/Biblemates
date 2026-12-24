import { useEffect, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import {
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated'
import { createPicture, Group, Picture, Skia } from '@shopify/react-native-skia'
import { bezier, BN, BX, DAWN, drawArt, PA, pose, TW } from '@biblemates/pasture'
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
  ui,
  useUi,
} from '../store'

export const NIGHT_MS = 5400
const EASE_MS = 1100
/** From evening to just past dawn. */
const FROM = 20.3
const HOURS = 24 + DAWN + 0.7 - FROM

/** From evening to dawn: moves `light`, turns the farm at 60 %, then ends. */
export function Night() {
  const reduce = useReducedMotion()
  /** ms into the night, and into the easing that follows it. */
  const at = useSharedValue(0)
  const to = useSharedValue(-1)

  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet'
    if (reduce) return
    at.value += Math.min(100, timeSincePreviousFrame ?? 0)
    const k = Math.min(1, at.value / NIGHT_MS)
    if (k < 1) light.value = (FROM + HOURS * k) % 24
    else if (to.value >= 0) {
      const a = DAWN + 0.7,
        b = to.value < a ? to.value + 24 : to.value,
        e = Math.min(1, (at.value - NIGHT_MS) / EASE_MS)
      light.value = (a + (b - a) * e) % 24
    }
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
    if (reduce) {
      end()
      return
    }
    light.value = FROM
    glide(camStart('farm'), 500)
    const timers = [
      setTimeout(turn, NIGHT_MS * 0.6),
      setTimeout(() => void (to.value = hour()), NIGHT_MS),
      setTimeout(end, NIGHT_MS + EASE_MS),
    ]
    return () => timers.forEach(clearTimeout)
  }, [reduce, to])

  return (
    <View
      style={StyleSheet.absoluteFill}
      accessible
      accessibilityViewIsModal
      accessibilityLabel="The night is passing on the farm"
    />
  )
}

function morningLine(st: ReturnType<typeof farm>['st']) {
  const raising = st.bl.find((b) => !b.done)
  if (raising) {
    const left = 3 - raising.d
    return `Good morning! ${raising.d === 1 ? 'The frame is up' : 'The walls are up'}. Noa will be done ${left === 1 ? 'tomorrow' : `in ${left} days`}.`
  }
  return st.wellok ? 'Good morning! There is a can of water in the well.' : 'Good morning!'
}

/** The cart leaving with the box and coming back with coins, in Skia. */
export function NightLayer(_: { stage: Stage }) {
  const night = useUi((s) => s.scene?.k === 'night')
  return night ? <Haul /> : null
}

const OUT = { at: 216, ms: 2300 }
const BACK = { at: 3348, ms: 1900, fade: 400, wait: 300 }
/** Where the cart waits: by the house. */
const HOME = BN * TW - 70
const WIDTH = 62
const TOP = 226

function Haul() {
  const reduce = useReducedMotion()
  const from = useSharedValue(clock.value)
  // only a box with something in it is hauled
  const full = useMemo(() => Object.values(farm().st.box).some((n) => n > 0), [])
  const art = useMemo(() => [drawing(PA.cart()), drawing(PA.cart(1))], [])
  const out = clip('cart/crops'),
    back = clip('cart/coins')
  useEffect(() => {
    from.value = clock.value
  }, [from])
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
      if (home >= 0 && home < BACK.ms + BACK.wait + BACK.fade) {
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
