/** The canvas has nothing for a screen reader: a labelled, touch-through view over every building. */
import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { TOWN, TW } from '@biblemates/pasture'
import type { Stage } from '../../stage'
import { camera, useUi } from '../../store'
import { open } from './taps'
import { spots } from './town'
import { useTown } from './useTown'

export function Places({ stage: { u } }: { stage: Stage }) {
  const town = useTown(),
    place = useUi((s) => s.place),
    free = useUi((s) => !s.sheet && !s.room && !s.scene && !s.ride && !s.build && !s.locked)
  const here = useMemo(
    () =>
      spots(town)
        .filter((s) => s.x + s.w / 2 < TOWN * TW === (place === 'town'))
        .sort((a, b) => a.x - b.x),
    [town, place],
  )
  const follow = useAnimatedStyle(() => ({
    transform: [{ translateX: -camera.x.value * u }, { translateY: -camera.y.value * u }],
  }))
  if (!free) return null
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, follow]}>
      {here.map((s) => (
        <View
          key={s.id}
          accessible
          accessibilityRole="button"
          accessibilityLabel={s.label}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={() => open(s.target)}
          onAccessibilityTap={() => open(s.target)}
          style={{
            position: 'absolute',
            left: s.x * u,
            top: s.y * u,
            width: s.w * u,
            height: s.h * u,
          }}
        />
      ))}
    </Animated.View>
  )
}
