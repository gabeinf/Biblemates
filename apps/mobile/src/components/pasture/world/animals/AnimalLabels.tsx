/** The canvas has nothing for a screen reader: a labelled, touch-through view over every animal, and the hello bubble. */
import { useEffect, useState } from 'react'
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { TOWN, TW } from '@biblemates/pasture'
import { animalColors as ac } from '../../../../theme/pasture/animals'
import { rubik } from '../../../../theme/pasture/stage'
import type { Stage } from '../../stage'
import { camera, useUi } from '../../store'
import { greet, useBarnabyOut, useHerd, whereIs, type Walker } from './herd'

export function AnimalLabels({ stage: { u } }: { stage: Stage }) {
  const { herd, hello } = useHerd()
  const barnaby = useBarnabyOut()
  const place = useUi((s) => s.place),
    free = useUi((s) => !s.sheet && !s.room && !s.scene && !s.ride && !s.build && !s.locked)
  const follow = useAnimatedStyle(() => ({
    transform: [{ translateX: -camera.x.value * u }, { translateY: -camera.y.value * u }],
  }))
  const speaker = hello && herd.find((w) => w.name === hello.name)
  if (!free) return null
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, follow]}>
      {herd
        .filter((w) => w.c < TOWN === (place === 'town') && (barnaby || w.kind !== 'barnaby'))
        .sort((a, b) => a.c - b.c)
        .map((w) => (
          <Target key={w.name} w={w} u={u} />
        ))}
      {hello && speaker && <Bubble key={hello.id} w={speaker} text={hello.text} u={u} />}
    </Animated.View>
  )
}

/** One that is out of view waits at the edge, so a screen reader still finds it. */
function Target({ w, u }: { w: Walker; u: number }) {
  const rest = useReducedMotion()
  const { walk, w: width, h } = w
  const at = useAnimatedStyle(() => {
    const s = walk.value,
      left = camera.x.value
    return {
      left: Math.max(left, Math.min(left + 299 - width, s.x)) * u,
      top: s.y * u,
    }
  })
  return (
    <Animated.View
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Talk to ${w.name}`}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => greet(w.name, rest)}
      onAccessibilityTap={() => greet(w.name, rest)}
      style={[{ position: 'absolute', width: Math.max(width, TW) * u, height: h * u }, at]}
    />
  )
}

function Bubble({ w, text, u }: { w: Walker; text: string; u: number }) {
  const [width, setWidth] = useState(0)
  const [{ x, y }] = useState(() => whereIs(w))
  const center = x + w.w / 2
  useEffect(() => AccessibilityInfo.announceForAccessibility(`${w.name}: ${text}`), [w.name, text])
  // rises in, stays, fades on: 2.1 s in all
  const rest = useReducedMotion(),
    shown = useSharedValue(0),
    rise = useSharedValue(6)
  useEffect(() => {
    // reduced motion skips delays, so it simply appears and goes with the bubble's own timer
    if (rest) {
      shown.value = 1
      rise.value = 0
      return
    }
    shown.value = withSequence(withTiming(1, { duration: 170 }), withDelay(1550, withTiming(0)))
    rise.value = withSequence(withTiming(0, { duration: 170 }), withDelay(1550, withTiming(-4)))
  }, [rest, shown, rise])
  const at = useAnimatedStyle(() => {
    const half = width / u / 2 + 6
    return {
      left:
        Math.max(camera.x.value + half, Math.min(camera.x.value + 299 - half, center)) * u -
        width / 2,
      opacity: width ? shown.value : 0,
      marginTop: rise.value * u,
    }
  })
  return (
    <Animated.View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        {
          position: 'absolute',
          // one line of text: 13 and 4 of padding each way, ending 6 over the animal
          top: (y - 6 - 21) * u,
          paddingVertical: 4 * u,
          paddingHorizontal: 9 * u,
          borderRadius: 11 * u,
          backgroundColor: ac.bubble,
          boxShadow: `0 ${2 * u}px 0 ${ac.bubbleEdge}`,
        },
        at,
      ]}
    >
      <View
        style={{
          position: 'absolute',
          alignSelf: 'center',
          bottom: -3 * u,
          width: 7 * u,
          height: 7 * u,
          backgroundColor: ac.bubble,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <Text
        numberOfLines={1}
        style={{ fontFamily: rubik[600], fontSize: 10 * u, lineHeight: 13 * u, color: ac.words }}
      >
        {text}
      </Text>
    </Animated.View>
  )
}
