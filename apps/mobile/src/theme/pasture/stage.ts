/** Colors and fonts of the pasture's stage and shared parts. Each later card keeps its own file beside this one. */
export const stageColors = {
  skyTop: '#78C2EC',
  skyLow: '#DDF1F2',
  grass: '#A0C262',
  grassDark: '#86AC4C',
  dim: '#1B1208',
  sheet: '#FFFBF2',
  grab: '#00000022',
  grabLight: '#FFFFFF80',
  shop: '#F4E4C5',
  bag: '#B9824E',
  white: '#FFFFFF',
  closeEdge: '#00000033',
  title: '#3D3226',
  body: '#8A7A62',
  button: '#5DAE48',
  buttonEdge: '#438832',
  buttonAlt: '#6C7BD9',
  buttonAltEdge: '#4F5CB0',
  buttonOff: '#D7D2C4',
  buttonOffEdge: '#BDB8AA',
  outline: '#1D1D2B',
  line: '#4A3A28',
  lineEdge: '#D7D2C2',
} as const

/** Rubik by weight. Loaded by PastureGame before anything draws. */
export const rubik = {
  500: 'Rubik_500Medium',
  600: 'Rubik_600SemiBold',
  700: 'Rubik_700Bold',
  800: 'Rubik_800ExtraBold',
} as const

/** The x of every close button. */
export const CLOSE_ICON =
  '<svg width="11" height="11" viewBox="0 0 24 24" stroke="#6B5238" stroke-width="4.200" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>'
