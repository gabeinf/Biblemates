/** Inside the house and the coop. */
export const roomColors = {
  /** By season: the grass behind the room, and its darker foot. */
  grass: ['#B2BC6B', '#A9C85A', '#C6A95E', '#E9F0F5'],
  foot: ['#97A758', '#8AB248', '#A98B48', '#CFDDE7'],
  path: '#D9BE8B',
  dusk: '#3A3A78',
  glow: ['#FFD98ACC', '#FFB84D55', '#FFB84D00'],
  mote: '#FFF1C4',
  sparkle: '#FFF6C8',
  z: '#FFFFFF',
  zGlow: '#2A2F60',
  card: '#FFFBF2',
  text: '#3D3226',
  soft: '#6A5A44',
  rule: '#EFE4CB',
  ref: '#3F8F86',
  pill: '#4A3A28',
  white: '#FFFFFF',
  shadow: '#0000004D',
  arrow: '#5DAE48',
  bubbleEdge: '#D7D2C2',
}

/** Planks of the two rooms' back walls. */
export const WALLS = {
  house: ['#F6E8CB', '#EAD6AC', '#DCC596'],
  coop: ['#DDB175', '#C99A5C', '#B08045'],
}

export const BACK_ICON = `<svg width="9" height="12" viewBox="0 0 9 12"><path d="M7 1.500L2 6l5 4.500" fill="none" stroke="${roomColors.arrow}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>`

/** The twinkle on a thing nobody has touched yet. */
export const SPARKLE = `<svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 0L8.400 5.600L14 7L8.400 8.400L7 14L5.600 8.400L0 7L5.600 5.600Z" fill="${roomColors.sparkle}"/></svg>`
