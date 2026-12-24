import { useEffect, useRef } from 'react'
import { PixelRatio } from 'react-native'
import { useReducedMotion, useSharedValue } from 'react-native-reanimated'
import { Group, useTypeface } from '@shopify/react-native-skia'
import { Rubik_800ExtraBold } from '@expo-google-fonts/rubik/800ExtraBold'
import { Z, type Stage } from '../stage'
import { farm, onFx, useFarm } from '../store'
import { bitsFor, type Bit } from './field/bits'
import { Moving } from './field/live'

/** Plays what `onFx` brings: dust, drops, items flying to `spot('tool')`, +n labels. Tiles shake and hop in Field. */
export function Effects({ stage }: { stage: Stage }) {
  const face = useTypeface(Rubik_800ExtraBold)
  const rest = useReducedMotion()
  const bits = useSharedValue<Bit[]>([])
  const water = useFarm((f) => f.st.water)
  const before = useRef(water)
  useEffect(() => {
    before.current = water
  }, [water])
  useEffect(() => {
    let playing: Bit[] = []
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const stop = onFx((fx) => {
      const px = stage.u * PixelRatio.get(),
        made = bitsFor(fx, stage, px, face, rest, farm().st.water - before.current)
      if (!made.length) return
      bits.value = playing = [...playing, ...made]
      const t = setTimeout(
        () => {
          timers.delete(t)
          bits.value = playing = playing.filter((b) => !made.includes(b))
        },
        // the first frame that draws them starts their time
        Math.max(...made.map((b) => b.ms)) + 100,
      )
      timers.add(t)
    })
    return () => {
      stop()
      timers.forEach(clearTimeout)
      bits.value = []
    }
  }, [stage, face, rest, bits])
  return (
    <Group zIndex={Z.fx}>
      <Moving items={bits} />
    </Group>
  )
}
