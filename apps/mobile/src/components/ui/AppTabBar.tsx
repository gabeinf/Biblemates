import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated'
import { useFonts } from 'expo-font'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { control, useTheme } from '../../theme'
import { useTabBarHidden, useTabBarTint } from '../../lib/tab-bar'
import { TAB, TAB_BADGE_FONT, TAB_LABEL_FONT, TAB_SKINS, tabScale } from '../../theme/tab-bar'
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

/** Opaque 5-tab bar (Pasture, Quests, Today, Circle, Study), tinted by the active screen. */
export function AppTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme()
  const hidden = useTabBarHidden()
  const override = useTabBarTint()
  const left = useQuestBadge()
  useFonts({ Rubik_500Medium, Rubik_700Bold })
  const k = tabScale(useWindowDimensions().width)
  const reduce = useReducedMotion()
  // Plan detail is a hidden tab that lives under Study: keep Study lit and its tint.
  const route0 = state.routes[state.index]?.name
  const current = route0 === 'plan' ? 'study' : route0
  const skin = override ?? TAB_SKINS[current ?? ''] ?? null
  // The pasture runs behind the bar, so there it floats and slides away; everywhere else it takes its own room.
  const floats = current === 'pasture'
  const height = TAB.content * k + insets.bottom
  const away = floats && hidden
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: withTiming(away ? height + 8 : 0, { duration: reduce ? 0 : 340, easing: SLIDE }) }],
  }))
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
          borderTopWidth: skin ? 0 : 1,
          backgroundColor: skin?.bg ?? theme.surface,
          borderTopColor: skin ? 'transparent' : theme.border,
          paddingBottom: insets.bottom,
        },
        slide,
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
          <Pressable
            key={name}
            onPress={press}
            accessibilityRole="tab"
            accessibilityLabel={badge ? `${label}, ${left} daily ${left === 1 ? 'quest' : 'quests'} left` : label}
            accessibilityState={{ selected }}
            style={[
              styles.item,
              {
                height: TAB.button * k,
                borderRadius: TAB.radius * k,
                gap: TAB.gap * k,
              },
              selected && { backgroundColor: skin?.active ?? theme.primaryTint },
            ]}
          >
            <TabIcon name={name} width={TAB.iconW * k} height={TAB.iconH * k} />
            {badge && (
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
            <AppText
              variant="tab"
              style={[
                styles.label,
                {
                  fontSize: TAB.label * k,
                  lineHeight: TAB.labelLine * k,
                  color: skin?.label ?? (selected ? theme.primary : theme.textSecondary),
                },
              ]}
              maxFontSizeMultiplier={DT_CAP}
            >
              {label}
            </AppText>
          </Pressable>
        )
      })}
    </Animated.View>
  )
}

// Sizes that scale with the screen live in TAB (theme/tab-bar.ts) and are applied inline above.
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-start' },
  floats: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  item: { flex: 1, minHeight: control.minTouch, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: TAB_LABEL_FONT, letterSpacing: 0 },
})
