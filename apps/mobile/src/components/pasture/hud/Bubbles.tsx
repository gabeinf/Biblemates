/** What is waiting over the market box, the well and the coop. They ride with the world. */
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { BX, GY, PA, TH, total, TW, WL, type Farm } from '@biblemates/pasture'
import { hudColors as c, hudIcons } from '../../../theme/pasture/hud'
import { ArtImage } from '../parts/ArtImage'
import { Coin } from '../parts/Coin'
import { useStage } from '../stage'
import { camera, toDawn } from '../store'
import { GUIDE } from '../story/steps'
import { open } from '../world/ground/taps'
import type { Target } from '../world/ground/town'
import { Bob, Label } from './shared'

type Bubble = {
  id: string
  /** World px: the middle of its foot. */
  x: number
  y: number
  text: string
  label: string
  icon: 'egg' | 'coin' | 'moon' | 'drop'
  gold?: boolean
  target: Target
}

export function bubblesOf(f: Farm): Bubble[] {
  const { st } = f,
    out: Bubble[] = []
  const coop = st.bl.findIndex((b) => b.k === 'coop' && b.done),
    eggs = total(st.eggs),
    // the guide's arrow stands where these would
    asked = GUIDE[st.g]?.k
  if (coop >= 0 && eggs) {
    const b = st.bl[coop]!
    out.push({
      id: 'egg',
      x: (b.c + 2) * TW,
      y: GY + (b.r + 3) * TH - 100,
      text: String(eggs),
      label: `${eggs} egg${eggs > 1 ? 's' : ''} in the coop`,
      icon: 'egg',
      target: { building: coop },
    })
  }
  const box = { id: 'box', x: (BX + 0.9) * TW, y: 212, target: 'box' as const }
  if (st.report)
    out.push({
      ...box,
      x: (BX + 0.6) * TW,
      text: 'Sold!',
      label: 'Sold! See yesterday’s sale',
      icon: 'coin',
      gold: true,
    })
  else if (total(st.box) && asked !== 'box') {
    const wait = toDawn()
    out.push({ ...box, text: wait, label: `Market box, sells in ${wait}`, icon: 'moon' })
  }
  if (!st.water && st.wellok && st.own.water && asked !== 'fill')
    out.push({
      id: 'well',
      x: (WL + 0.5) * TW,
      y: 192,
      text: st.well ? 'Refill' : 'Dry',
      label: st.well
        ? 'Your can is empty. Refill at the well'
        : 'Your can is empty. The well is dry',
      icon: 'drop',
      target: 'well',
    })
  return out
}

const MINUTE = 60_000

export function Bubbles({ farm: f }: { farm: Farm }) {
  const { u } = useStage()
  // the wait for dawn is written in minutes
  const [, again] = useState(0)
  useEffect(() => {
    const t = setInterval(() => again((n) => n + 1), MINUTE)
    return () => clearInterval(t)
  }, [])
  const follow = useAnimatedStyle(() => ({
    transform: [{ translateX: -camera.x.value * u }, { translateY: -camera.y.value * u }],
  }))
  return (
    <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, follow]}>
      {bubblesOf(f).map((b) => (
        <View
          key={b.id}
          pointerEvents="box-none"
          // a wide slot centred on the foot, so the bubble can be any width
          style={{
            position: 'absolute',
            left: (b.x - 60) * u,
            top: (b.y - 23) * u,
            width: 120 * u,
            alignItems: 'center',
          }}
        >
          <Bob ms={2600}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={b.label}
              onPress={() => open(b.target)}
              hitSlop={10 * u}
              style={{
                height: 23 * u,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4 * u,
                paddingLeft: 6 * u,
                paddingRight: 9 * u,
                borderRadius: 12 * u,
                backgroundColor: b.gold ? c.bubbleGold : c.white,
                boxShadow: `0 ${3 * u}px 0 ${b.gold ? c.bubbleGoldEdge : c.sayEdge}`,
              }}
            >
              <View
                style={{
                  position: 'absolute',
                  left: '50%',
                  bottom: -3 * u,
                  width: 7 * u,
                  height: 7 * u,
                  backgroundColor: b.gold ? c.bubbleGold : c.white,
                  transform: [{ rotate: '45deg' }],
                }}
              />
              {b.icon === 'egg' && <ArtImage svg={PA.egg(15)} size={15} />}
              {b.icon === 'coin' && <Coin size={14} />}
              {b.icon === 'moon' && <ArtImage svg={hudIcons.wait} />}
              {b.icon === 'drop' && <ArtImage svg={hudIcons.drop} />}
              <Label size={9.5} color={b.gold ? c.bubbleGoldText : c.text}>
                {b.text}
              </Label>
            </Pressable>
          </Bob>
        </View>
      ))}
    </Animated.View>
  )
}
