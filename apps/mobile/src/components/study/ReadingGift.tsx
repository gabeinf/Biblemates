import { useEffect, useState } from 'react'
import { AccessibilityInfo, Pressable } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { giftBrought, useReadingGift } from '../../lib/reading-minutes'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'
import { Box, EASE_OUT, Txt } from '../quests/parts'
import { LambView } from '../ui/LambView'
import { SeedIcon } from '../ui/SeedIcon'

const STAYS_MS = 5000
const LINE = 'Here is a gift for reading.'

/**
 * The server gave a packet for the minutes read (at 3, 15, 45... a day): Woolly slides up with it, and away after 5 seconds or
 * on a tap. While `busy` (a selection, a sheet, the keyboard) he waits, and gets his full 5 seconds later.
 */
export function ReadingGift({ busy }: { busy: boolean }) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const reduce = useReducedMotion()
  const gift = useReadingGift()
  const visible = gift && !busy
  const [mounted, setMounted] = useState(false)
  const p = useSharedValue(0)
  const h = 58 * u + Math.max(insets.bottom, 26 * u)
  if (visible && !mounted) setMounted(true)
  useEffect(() => {
    if (visible) AccessibilityInfo.announceForAccessibility(LINE) // he is gone before a finger finds him
  }, [visible])
  useEffect(() => {
    p.value = withTiming(visible ? 1 : 0, {
      duration: reduce ? 0 : visible ? 320 : 220,
      easing: EASE_OUT,
    })
    const t = visible
      ? setTimeout(giftBrought, STAYS_MS)
      : setTimeout(() => setMounted(false), reduce ? 0 : 240) // after the slide-out
    return () => clearTimeout(t)
  }, [visible, reduce, p])
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * h }] }))
  if (!mounted) return null
  return (
    <Animated.View
      testID="reading-gift"
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: h,
          backgroundColor: sc.cream,
          borderTopWidth: 1,
          borderTopColor: sc.dock,
        },
        slide,
      ]}
    >
      <Pressable
        style={{ flex: 1 }}
        onPress={giftBrought}
        accessibilityRole="button"
        accessibilityLabel={LINE}
        accessibilityHint="Closes this"
      >
        <Box x={16} y={5} w={62} h={60}>
          <LambView view="front" look="default" size={62 * u} mood="happy" />
        </Box>
        <Box x={88} y={0} w={150} h={58} style={{ justifyContent: 'center' }}>
          <Txt size={11.5} weight={700} color={qc.text}>
            {LINE}
          </Txt>
        </Box>
        <Box x={246} y={11}>
          <SeedIcon size={36 * u} />
        </Box>
      </Pressable>
    </Animated.View>
  )
}
