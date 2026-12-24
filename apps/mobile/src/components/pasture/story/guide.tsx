/** The guided start on screen: it moves the steps on, and points. */
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { DashPathEffect, Group, RoundedRect } from '@shopify/react-native-skia'
import { GY, TH, TW } from '@biblemates/pasture'
import { storyColors as c, storyIcons } from '../../../theme/pasture/story'
import { ArtImage } from '../parts/ArtImage'
import { useStage, Z, type Stage } from '../stage'
import { camera, clock, farm, onFx, run, say, useFarm, useUi } from '../store'
import { pointers, type Arrow, type Pointers } from './pointers'
import { advance, guideStep } from './steps'

export { guideStep, type GuideStep } from './steps'

/** Flying wood and picked crops land before the card moves on. */
const SETTLE_MS = 450
const LOOK_MS = 700

/** Where to point now. Looked at again now and then: the view may have moved. */
function usePointers(): Pointers {
  useFarm()
  const place = useUi((s) => s.place)
  const rail = useUi((s) => s.rail)
  const gone = useUi((s) => !!(s.scene || s.sheet || s.room || s.ride || s.build || s.locked))
  const [, again] = useState(0)
  const guiding = farm().st.g < 99
  useEffect(() => {
    if (!guiding) return
    const t = setInterval(() => again((n) => n + 1), LOOK_MS)
    return () => clearInterval(t)
  }, [guiding])
  return gone ? {} : pointers(farm(), { place, rail, cam: camera.x.value })
}

/** Arrows over the world, in views. Also moves the guide on, and never lets it strand a tired player. */
export function Guide() {
  const f = useFarm()
  const free = useUi((s) => !(s.scene || s.sheet || s.room || s.ride || s.build || s.locked))
  const step = f.st.intro ? guideStep(f) : null
  const done = !!step && step.have >= step.of

  useEffect(() => {
    if (!free || !done) return
    const t = setTimeout(() => {
      let moved: ReturnType<typeof advance> = null
      run((g) => void (moved = advance(g)))
      const line = (moved as ReturnType<typeof advance>)?.line
      if (line) say(line, line.length > 70 ? 7000 : 5600)
    }, SETTLE_MS)
    return () => clearTimeout(t)
  }, [free, done, f.st.g])

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const off = onFx((fx) => {
      if (farm().st.g >= 99 || !fx.some((x) => x.t === 'tired')) return
      // after the farm's own "too tired" line
      clearTimeout(t)
      t = setTimeout(() => {
        run((g) => g.gain(50 - g.st.en))
        say('Barnaby: “You are worn out. Here, half my bread.”', 4200)
      })
    })
    return () => {
      off()
      clearTimeout(t)
    }
  }, [])

  const { arrow } = usePointers()
  return arrow ? <Pointer arrow={arrow} /> : null
}

function Pointer({ arrow }: { arrow: Arrow }) {
  const { u, height, top } = useStage()
  const still = useReducedMotion()
  const bob = useSharedValue(0)
  useEffect(() => {
    bob.value = still ? 0 : withRepeat(withTiming(-8 * u, { duration: 800 }), -1, true)
  }, [still, u, bob])
  const world = arrow.at === 'world' ? arrow : null
  // the drawing points down; it is turned to point elsewhere, so the bob always goes "back"
  const turn = { tool: '-90deg', left: '90deg', town: '180deg', world: '0deg' }[arrow.at]
  const place = world
    ? { left: (world.x - 13) * u, top: (world.y - 34) * u }
    : arrow.at === 'tool'
      ? { right: 76 * u, top: (height / 2 - 15) * u }
      : arrow.at === 'left'
        ? { left: 22 * u, top: (height / 2 - 15) * u }
        : { left: 37 * u, top: (138 + top) * u }
  const follow = useAnimatedStyle(() => ({
    transform: world
      ? [{ translateX: -camera.x.value * u }, { translateY: -camera.y.value * u }]
      : [],
  }))
  const bobbing = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }))
  return (
    <Animated.View
      testID={`guide-arrow-${arrow.at}`}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, follow]}
    >
      <View style={[{ position: 'absolute', transform: [{ rotate: turn }] }, place]}>
        <Animated.View style={bobbing}>
          <ArtImage svg={storyIcons.pointer} />
        </Animated.View>
      </View>
    </Animated.View>
  )
}

/** Dashed tiles in the world, in Skia: where the first soil could go. */
export function GuideLayer(_: { stage: Stage }) {
  const { ghosts } = usePointers()
  const pulse = useDerivedValue(() => 0.75 + 0.25 * Math.sin((clock.value / 1400) * 2 * Math.PI))
  if (!ghosts?.length) return null
  return (
    <Group zIndex={Z.fx} opacity={pulse}>
      {ghosts.map(([col, row]) => (
        <RoundedRect
          key={`${col},${row}`}
          x={col * TW + 3}
          y={GY + row * TH + 3}
          width={TW - 6}
          height={TH - 6}
          r={6}
          style="stroke"
          strokeWidth={2}
          color={c.dashed}
        >
          <DashPathEffect intervals={[4, 3]} />
        </RoundedRect>
      ))}
    </Group>
  )
}
