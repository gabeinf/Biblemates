import { Pressable, StyleSheet, View } from 'react-native'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import Ionicons from '@expo/vector-icons/Ionicons'
import { border, control, icon as iconSize, radius, space, useTheme } from '../../theme'
import { useTabBarHidden, useTabBarTint } from '../../lib/tab-bar'
import { useQuestBadge } from '../../hooks/use-quest-state'
import { AppText } from './AppText'
import { haptic } from './haptics'
import { qc } from '../../theme/quests'

type Icon = React.ComponentProps<typeof Ionicons>['name']
const ITEMS: { name: string; label: string; icon: Icon; active: Icon }[] = [
  { name: 'pasture', label: 'Pasture', icon: 'leaf-outline', active: 'leaf' },
  { name: 'quests', label: 'Quests', icon: 'trophy-outline', active: 'trophy' },
  { name: 'today', label: 'Today', icon: 'sunny-outline', active: 'sunny' },
  { name: 'circle', label: 'Circle', icon: 'people-outline', active: 'people' },
  { name: 'study', label: 'Study', icon: 'library-outline', active: 'library' },
]
const DT_CAP = 1.2
const RING = control.minTouch + space.xs

/**
 * Opaque 5-tab bar (Pasture, Quests, Today, Circle, Study). A screen may tint it with `setTabBarTint` (Circle does). Today is raised and wears a progress ring.
 * `todayProgress` is 0..1 (tasks done / tasks). shortcut: the ring fills in quarters (border sides, no SVG dependency), upgrade to an arc when react-native-svg lands.
 */
export function AppTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
  todayProgress = 0,
}: BottomTabBarProps & { todayProgress?: number }) {
  const theme = useTheme()
  const hidden = useTabBarHidden()
  const skin = useTabBarTint()
  const claimable = useQuestBadge()
  if (hidden) return null
  const current = state.routes[state.index]?.name
  const quarters = Math.round(Math.min(Math.max(todayProgress, 0), 1) * 4)
  const done = quarters === 4

  return (
    <View
      accessibilityRole="tabbar"
      style={[
        styles.bar,
        {
          backgroundColor: skin?.bg ?? theme.surface,
          borderTopColor: skin ? 'transparent' : theme.border,
          paddingBottom: Math.max(insets.bottom, space.xs),
        },
      ]}
    >
      {ITEMS.map(({ name, label, icon, active }) => {
        const route = state.routes.find((r) => r.name === name)
        if (!route) return null
        const selected = current === name
        const raised = name === 'today'
        const tint = skin ? skin.label : selected ? theme.primary : theme.textSecondary
        const press = () => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
          if (!selected && !e.defaultPrevented) {
            haptic.tap()
            navigateToTab(route.key)
          }
        }
        const glyph = (
          <Ionicons
            name={selected ? active : icon}
            size={raised ? iconSize.lg : iconSize.md}
            color={tint}
          />
        )
        return (
          <Pressable
            key={name}
            onPress={press}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            accessibilityValue={
              raised ? { text: done ? 'All tasks done' : `${quarters} of 4 tasks done` } : undefined
            }
            style={styles.item}
          >
            {raised ? (
              <View
                testID="today-ring"
                accessibilityValue={{ min: 0, max: 4, now: quarters }}
                style={[
                  styles.ring,
                  {
                    backgroundColor: selected ? theme.primaryTint : theme.surface,
                    borderColor: theme.border,
                    ...(done
                      ? { borderColor: theme.success }
                      : quarters > 0 && {
                          borderTopColor: theme.progress,
                          borderRightColor: quarters > 1 ? theme.progress : theme.border,
                          borderBottomColor: quarters > 2 ? theme.progress : theme.border,
                        }),
                  },
                ]}
              >
                <View style={styles.center}>
                  {done ? (
                    <Ionicons name="checkmark" size={iconSize.lg} color={theme.success} />
                  ) : (
                    glyph
                  )}
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.pill,
                  selected && { backgroundColor: skin?.active ?? theme.primaryTint },
                ]}
              >
                {glyph}
                {name === 'quests' && claimable > 0 && (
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
            )}
            <AppText variant="tab" style={{ color: tint }} maxFontSizeMultiplier={DT_CAP}>
              {label}
            </AppText>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', borderTopWidth: 1, paddingTop: space.xs },
  item: { flex: 1, alignItems: 'center', gap: space.xxs, minHeight: control.minTouch },
  pill: {
    width: control.minTouch + space.sm,
    height: space.xl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // -space.md lifts the center item above the bar's top edge.
  ring: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: border.thick,
    marginTop: -space.md,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-45deg' }],
  },
  center: { transform: [{ rotate: '45deg' }] },
  // Quests reference: red 14 x 14 badge, radius 5, at the icon's top right.
  badge: {
    position: 'absolute',
    top: 0,
    right: 6,
    width: 14,
    height: 14,
    borderRadius: 5,
    backgroundColor: qc.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: qc.white, fontSize: 9, lineHeight: 12 },
})
