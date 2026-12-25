/** The energy bar beside a held tool: green, amber, red. It shakes when there is not enough. */
import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { PA, type Farm } from '@biblemates/pasture'
import { hudColors as c } from '../../../theme/pasture/hud'
import { ArtImage } from '../parts/ArtImage'
import { useStage } from '../stage'
import { mark, onFx, setUi } from '../store'

export const energyColor = (part: number) =>
  part <= 0.2 ? c.energyLow : part <= 0.5 ? c.energyMid : c.energy

export function Energy({ farm: f, show }: { farm: Farm; show: boolean }) {
  const { u, height } = useStage()
  const still = useReducedMotion()
  const { en } = f.st,
    max = f.maxEnergy(),
    part = Math.max(0, Math.min(1, en / max))
  const fill = useSharedValue(part),
    x = useSharedValue(0)
  const [up, setUp] = useState(false)
  const before = useRef(en)
  useEffect(() => mark('energy', { x: 247, y: height / 2 + 44, w: 26, h: 122 }), [height])
  useEffect(() => {
    fill.value = still ? part : withTiming(part, { duration: 250 })
  }, [part, still, fill])
  useEffect(() => {
    const more = en > before.current
    before.current = en
    if (more) setUp(true)
  }, [en])
  useEffect(() => {
    if (!up) return
    const t = setTimeout(() => setUp(false), 700)
    return () => clearTimeout(t)
  }, [up])
  useEffect(
    () =>
      onFx((fx) => {
        if (still || !fx.some((e) => e.t === 'tired')) return
        const to = (v: number) => withTiming(v, { duration: 80 })
        x.value = withSequence(to(-3 * u), to(0), to(3 * u), to(0))
      }),
    [still, u, x],
  )
  // barFill's rule, upright: never shorter than the bar is wide
  const level = useAnimatedStyle(() => ({
    height: `${fill.value * 100}%`,
    minHeight: fill.value > 0 ? 16 * u : 0,
    borderRadius: 8 * u,
  }))
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  if (!show) return null
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[{ position: 'absolute', right: 26 * u, top: (height / 2 + 44) * u }, shake]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Energy ${en} of ${max}. Tap to eat or rest`}
        onPress={() => setUi({ sheet: { k: 'eat' } })}
        hitSlop={{ top: 6 * u, bottom: 6 * u, left: 14 * u, right: 14 * u }}
        style={{ width: 26 * u, height: 122 * u }}
      >
        <View
          style={{
            position: 'absolute',
            left: 5 * u,
            top: 0,
            width: 16 * u,
            height: 104 * u,
            borderRadius: 9 * u,
            backgroundColor: c.energyTrack,
            boxShadow: `0 0 0 ${(up ? 4 : 2.5) * u}px ${up ? c.energyUp : c.badgeRing}, 0 ${3 * u}px 0 ${(up ? 4 : 2.5) * u}px ${up ? c.energyUpEdge : c.creamEdge}`,
            overflow: 'hidden',
          }}
        >
          <Animated.View
            testID="energy-level"
            style={[
              {
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: energyColor(part),
                boxShadow: `inset ${3 * u}px 0 0 ${c.energyShine}`,
              },
              level,
            ]}
          />
        </View>
        <View style={{ position: 'absolute', left: 3 * u, bottom: 0 }}>
          <ArtImage svg={PA.bolt(20)} size={20} />
        </View>
      </Pressable>
    </Animated.View>
  )
}
