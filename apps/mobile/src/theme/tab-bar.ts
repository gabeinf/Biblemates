import type { TabBarTint } from '../lib/tab-bar'

/** Bar colors per active screen (tab bar handoff). A screen may still override with `setTabBarTint`. */
const PILL = '#ffffff38'
export const TAB_SKINS: Record<string, TabBarTint> = {
  pasture: { bg: '#A9B66EF2', label: '#43502A', active: PILL },
  quests: { bg: '#BEDCBEF5', label: '#3E6B45', active: PILL },
  today: { bg: '#8FB873F2', label: '#3E6530', active: PILL },
  circle: { bg: '#EADCC0F2', label: '#7A5C2E', active: PILL },
  study: { bg: '#BFD8EBF2', label: '#3A5F80', active: PILL },
}

export const TAB_LABEL_FONT = 'Rubik_500Medium'
