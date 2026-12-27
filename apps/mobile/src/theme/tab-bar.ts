export type TabBarTint = { bg: string; label: string; active: string }

/**
 * Bar colors per tab (tab bar handoff). `active` is the selected tab's pill: white, as much of it as lifts that bar by the
 * same 6 steps of lightness (CIE L*), so it is as strong on a dark bar as on a pale one.
 */
export const TAB_SKINS = {
  pasture: { bg: '#A9B66EF2', label: '#43502A', active: '#ffffff35' },
  quests: { bg: '#BEDCBEF5', label: '#3E6B45', active: '#ffffff65' },
  today: { bg: '#8FB873F2', label: '#3E6530', active: '#ffffff33' },
  circle: { bg: '#EADCC0F2', label: '#7A5C2E', active: '#ffffff81' },
  study: { bg: '#BFD8EBF2', label: '#3A5F80', active: '#ffffff66' },
} satisfies Record<string, TabBarTint>

/** The pasture's bar darkens with its sky (packages/pasture, phases of the day). */
export const PASTURE_NIGHT: Record<string, TabBarTint | undefined> = {
  eve: { bg: '#59674BF2', label: '#FFFFFF', active: '#ffffff18' },
  late: { bg: '#2E4740F2', label: '#FFFFFF', active: '#ffffff13' },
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
