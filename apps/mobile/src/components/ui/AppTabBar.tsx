import { useEffect } from 'react'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated'
import { control } from '../../theme'
import { useTabBarHidden } from '../../lib/tab-bar'
import {
  PASTURE_NIGHT,
  TAB,
  TAB_BADGE_FONT,
  TAB_LABEL_FONT,
  TAB_SKINS,
  tabScale,
  type TabBarTint,
} from '../../theme/tab-bar'
import { lookOut, useUi } from '../pasture/store'
import { useQuestBadge } from '../../hooks/use-quest-state'
import { AppText } from './AppText'
import { haptic } from './haptics'
import { TabIcon, type TabIconName } from './TabIcon'
import { qc } from '../../theme/quests'

const ITEMS: { name: TabIconName; label: string }[] = [
  { name: 'pasture', label: 'Pasture' },
  { name: 'quests', label: 'Quests' },
  { name: 'today', label: 'Today' },
  { name: 'circle', label: 'Circle' },
  { name: 'study', label: 'Study' },
]

const DT_CAP = 1.2
const SLIDE = Easing.bezier(0.23, 1, 0.32, 1)
/** One tab's colors turn into the next one's. */
const BLEND = { duration: 200 }
const LOOK_MS = 30_000
const Label = Animated.createAnimatedComponent(AppText)

/** Opaque 5-tab bar (Pasture, Quests, Today, Circle, Study), tinted by the active tab. Every tint is known before its tab opens. */
export function AppTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const hidden = useTabBarHidden()
  const phase = useUi((s) => s.phase)
  const left = useQuestBadge()
  const k = tabScale(useWindowDimensions().width)
  const reduce = useReducedMotion()
  // Plan detail is a hidden tab that lives under Study: keep Study lit and its tint.
  const route0 = state.routes[state.index]?.name
  const current = route0 === 'plan' ? 'study' : route0
  const skin =
    (current === 'pasture' && PASTURE_NIGHT[phase]) ||
    (TAB_SKINS[current as keyof typeof TAB_SKINS] ?? TAB_SKINS.today)
  // From the other tabs, too: the pasture's hour is right before anyone goes there.
  useEffect(() => {
    lookOut()
    if (current === 'pasture') return
    const t = setInterval(lookOut, LOOK_MS)
    return () => clearInterval(t)
  }, [current])
  // The pasture runs behind the bar, so there it floats and slides away; everywhere else it takes its own room.
  const floats = current === 'pasture'
  const height = TAB.content * k + insets.bottom
  const away = floats && hidden
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: withTiming(away ? height + 8 : 0, { duration: reduce ? 0 : 340, easing: SLIDE }) }],
  }))
  const paint = useAnimatedStyle(() => ({ backgroundColor: withTiming(skin.bg, BLEND) }))
  if (hidden && !floats) return null

  return (
    <Animated.View
      accessibilityRole="tabbar"
      pointerEvents={away ? 'none' : 'auto'}
      accessibilityElementsHidden={away}
      importantForAccessibility={away ? 'no-hide-descendants' : 'auto'}
      testID="tab-bar"
      style={[
        styles.bar,
        floats && styles.floats,
        {
          height,
          paddingTop: TAB.padTop * k,
          paddingHorizontal: TAB.padSide * k,
          paddingBottom: insets.bottom,
        },
        slide,
        paint,
      ]}
    >
      {ITEMS.map(({ name, label }) => {
        const route = state.routes.find((r) => r.name === name)
        if (!route) return null
        const selected = current === name
        const badge = name === 'quests' && !selected && left > 0
        const press = () => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
          // Plan detail lights Study but is not the Study screen: pressing Study there goes back to it.
          if ((!selected || route0 === 'plan') && !e.defaultPrevented) {
            haptic.tap()
            navigateToTab(route.key)
          }
        }
        return (
          <Tab
            key={name}
            name={name}
            label={label}
            selected={selected}
            left={badge ? left : 0}
            skin={skin}
            k={k}
            onPress={press}
          />
        )
      })}
    </Animated.View>
  )
}

function Tab({
  name,
  label,
  selected,
  left,
  skin,
  k,
  onPress,
}: {
  name: TabIconName
  label: string
  selected: boolean
  /** Quests not done yet, 0 for no badge. */
  left: number
  skin: TabBarTint
  k: number
  onPress: () => void
}) {
  const pill = useAnimatedStyle(() => ({
    opacity: withTiming(selected ? 1 : 0, BLEND),
    backgroundColor: withTiming(skin.active, BLEND),
  }))
  const ink = useAnimatedStyle(() => ({ color: withTiming(skin.label, BLEND) }))
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={
        left ? `${label}, ${left} daily ${left === 1 ? 'quest' : 'quests'} left` : label
      }
      accessibilityState={{ selected }}
      style={[
        styles.item,
        { height: TAB.button * k, borderRadius: TAB.radius * k, gap: TAB.gap * k },
      ]}
    >
      <Animated.View
        testID={`pill-${name}`}
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: TAB.radius * k }, pill]}
      />
      <TabIcon name={name} width={TAB.iconW * k} height={TAB.iconH * k} />
      {!!left && (
        <View
          testID="quests-badge"
          style={{
            position: 'absolute',
            top: TAB.badgeTop * k,
            right: TAB.badgeRight * k,
            width: TAB.badge * k,
            height: TAB.badge * k,
            borderRadius: TAB.badgeRadius * k,
            backgroundColor: qc.red,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText
            variant="tab"
            style={{
              fontFamily: TAB_BADGE_FONT,
              fontSize: TAB.badgeText * k,
              lineHeight: TAB.badgeTextLine * k,
              letterSpacing: 0,
              color: qc.white,
            }}
            maxFontSizeMultiplier={1}
          >
            {left > 9 ? '9+' : left}
          </AppText>
        </View>
      )}
      <Label
        variant="tab"
        style={[styles.label, { fontSize: TAB.label * k, lineHeight: TAB.labelLine * k }, ink]}
        maxFontSizeMultiplier={DT_CAP}
      >
        {label}
      </Label>
    </Pressable>
  )
}

// Sizes that scale with the screen live in TAB (theme/tab-bar.ts) and are applied inline above.
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-start' },
  floats: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  item: { flex: 1, minHeight: control.minTouch, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: TAB_LABEL_FONT, letterSpacing: 0 },
})
