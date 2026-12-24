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

/** The pasture's bar darkens with its sky (packages/pasture, phases of the day). */
export const PASTURE_NIGHT: Record<string, TabBarTint | undefined> = {
  eve: { bg: '#59674BF2', label: '#FFFFFF', active: PILL },
  late: { bg: '#2E4740F2', label: '#FFFFFF', active: PILL },
}
/** What shows for the moment before the pasture draws: its own sky and grass. */
export const PASTURE_WAIT = ['#8FCBEA', '#DDF0F2', '#A9C85A', '#8AB248'] as const

export const TAB_LABEL_FONT = 'Rubik_500Medium'
export const TAB_BADGE_FONT = 'Rubik_700Bold'

/** Design-lab sizes (.nav6, drawn on a 299 wide frame). Multiply each by `tabScale(width)`. */
export const TAB = {
  padTop: 4,
  padSide: 4,
  content: 57,
  button: 53,
  radius: 12,
  gap: 3,
  // The lab draws 29 x 27; enlarged on request (the glyphs only fill ~80% of their viewBox).
  iconW: 36,
  iconH: 34,
  label: 8.5,
  labelLine: 10,
  badge: 14,
  badgeRadius: 5,
  badgeTop: 3,
  badgeRight: 5,
  badgeText: 9,
  badgeTextLine: 12,
} as const

/** The lab frame is 299 wide; scale up with the screen, but never below 1 or past 1.5 (tablets). */
export const tabScale = (width: number) => Math.min(1.5, Math.max(1, width / 299))
