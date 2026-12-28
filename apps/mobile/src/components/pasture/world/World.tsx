import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import { useDerivedValue } from 'react-native-reanimated'
import { Canvas, Group } from '@shopify/react-native-skia'
import { BuildLayer } from '../build/BuildMode'
import { useInput } from '../input'
import { NightLayer } from '../night/Night'
import type { Stage } from '../stage'
import { camera } from '../store'
import { GuideLayer } from '../story/guide'
import { Animals } from './Animals'
import { Effects } from './Effects'
import { Field } from './Field'
import { Ground, Light, Sky } from './Ground'

/** The one canvas of the world. Slots draw in design px; everything inside the second group moves with the camera. */
export function World({ stage }: { stage: Stage }) {
  const gesture = useInput(stage)
  const { min, max } = stage.pan
  useEffect(() => {
    camera.y.value = Math.max(min, Math.min(max, camera.y.value))
  }, [min, max])
  const moved = useDerivedValue(() => [
    { translateX: -camera.x.value },
    { translateY: -camera.y.value },
  ])
  return (
    <GestureDetector gesture={gesture}>
      <View style={StyleSheet.absoluteFill} collapsable={false} testID="pasture-world">
        {/* Light draws the sky under the rest, so the surface needs an alpha channel: Android's default for `opaque` has none. */}
        <Canvas style={StyleSheet.absoluteFill} opaque android={{ surfaceType: 'TextureView' }}>
          <Group transform={[{ scale: stage.u }]}>
            <Sky stage={stage} />
            <Group transform={moved}>
              <Ground stage={stage} />
              <Field stage={stage} />
              <Animals stage={stage} />
              <Effects stage={stage} />
              <BuildLayer stage={stage} />
              <GuideLayer stage={stage} />
              <NightLayer stage={stage} />
            </Group>
            <Light stage={stage} />
          </Group>
        </Canvas>
      </View>
    </GestureDetector>
  )
}
