import {
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withDecay,
} from 'react-native-reanimated'
import { usePanGesture } from 'react-native-gesture-handler'
import { camRange, type Stage } from './stage'
import { camera, useUi } from './store'

/** Fingers on the world. So far they move the view; working tiles and taps are card 4. Answers one gesture (compose inside). */
export function useInput(stage: Stage) {
  const [min, max] = camRange(useUi((s) => s.place))
  const locked = useUi((s) => s.locked || !!s.scene || !!s.ride || !!s.room)
  const reduce = useReducedMotion()
  const from = useSharedValue({ x: 0, y: 0 })
  const { u, pan } = stage
  return usePanGesture({
    enabled: !locked,
    minDistance: 5,
    onBegin: () => {
      'worklet'
      cancelAnimation(camera.x)
    },
    onActivate: () => {
      'worklet'
      from.value = { x: camera.x.value, y: camera.y.value }
    },
    onUpdate: (e) => {
      'worklet'
      camera.x.value = Math.max(min, Math.min(max, from.value.x - e.translationX / u))
      camera.y.value = Math.max(pan.min, Math.min(pan.max, from.value.y - e.translationY / u))
    },
    onDeactivate: (e) => {
      'worklet'
      if (!reduce)
        camera.x.value = withDecay({
          velocity: -e.velocityX / u,
          deceleration: 0.995,
          clamp: [min, max],
        })
    },
  })
}
