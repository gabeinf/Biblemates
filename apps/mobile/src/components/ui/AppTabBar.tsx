import { Pressable, StyleSheet, View } from 'react-native'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { useFonts } from 'expo-font'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { control, space, useTheme } from '../../theme'
import { useTabBarHidden, useTabBarTint } from '../../lib/tab-bar'
import { TAB_LABEL_FONT, TAB_SKINS } from '../../theme/tab-bar'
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

/** Opaque 5-tab bar (Pasture, Quests, Today, Circle, Study), tinted by the active screen. */
export function AppTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme()
  const hidden = useTabBarHidden()
  const override = useTabBarTint()
  const claimable = useQuestBadge()
  useFonts({ Rubik_500Medium })
  if (hidden) return null
  // Plan detail is a hidden tab that lives under Study: keep Study lit and its tint.
  const route0 = state.routes[state.index]?.name
  const current = route0 === 'plan' ? 'study' : route0
  const skin = override ?? TAB_SKINS[current ?? ''] ?? null

  return (
    <View
      accessibilityRole="tabbar"
      testID="tab-bar"
      style={[
        styles.bar,
        {
          backgroundColor: skin?.bg ?? theme.surface,
          borderTopColor: skin ? 'transparent' : theme.border,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {ITEMS.map(({ name, label }) => {
        const route = state.routes.find((r) => r.name === name)
        if (!route) return null
        const selected = current === name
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
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            style={[styles.item, selected && { backgroundColor: skin?.active ?? theme.primaryTint }]}
          >
            <View>
              <TabIcon name={name} />
              {name === 'quests' && !selected && claimable > 0 && (
                <View
                  testID="quests-badge"
                  accessibilityLabel={`${claimable} crate${claimable === 1 ? '' : 's'} ready`}
                  style={styles.badge}
                >
                  <AppText variant="tab" style={styles.badgeText} maxFontSizeMultiplier={1}>
                    {claimable}
                  </AppText>
                </View>
              )}
            </View>
            <AppText
              variant="tab"
              style={[styles.label, { color: skin?.label ?? (selected ? theme.primary : theme.textSecondary) }]}
              maxFontSizeMultiplier={DT_CAP}
            >
              {label}
            </AppText>
          </Pressable>
        )
      })}
    </View>
  )
}

// Handoff metrics: bar 81 tall (inset included), padding 4 4 0, buttons 53 high, radius 12, gap 3, label 8.5 / 500.
const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 81,
    paddingTop: space.xxs,
    paddingHorizontal: space.xxs,
    borderTopWidth: 1,
  },
  item: {
    flex: 1,
    height: 53,
    minHeight: control.minTouch,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: { fontFamily: TAB_LABEL_FONT, fontSize: 8.5, lineHeight: 10, letterSpacing: 0 },
  // Quests reference: red 14 x 14 badge, radius 5, hanging off the icon's top right (spec: top 3 / right 5 of a 58px button).
  badge: {
    position: 'absolute',
    top: -3,
    right: -9,
    width: 14,
    height: 14,
    borderRadius: 5,
    backgroundColor: qc.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: qc.white, fontSize: 9, lineHeight: 12 },
})
