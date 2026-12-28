/** Colors of the market box, bag, food and rebuild sheets, and the icons drawn only there. */
export const sheetColors = {
  title: '#3D3226',
  body: '#8A7A62',
  note: '#7A6A54',
  good: '#4F7F33',
  row: '#F9F1DF',
  rowEdge: '#00000012',
  step: '#F6EBD3',
  stepInk: '#8A6238',
  chip: '#F1E3C6',
  chipEdge: '#DCC79C',
  chipInk: '#6F4524',
  eat: '#5DAE48',
  eatEdge: '#438832',
  eatOff: '#D7D2C4',
  eatOffEdge: '#BDB8AA',
  white: '#FFFFFF',
  leatherTop: '#C48D57',
  leatherLow: '#B27B47',
  stitch: '#E7BE8A',
  tab: '#E6C797',
  tabInk: '#7A5530',
  bag: '#FFF8E9',
  cellEdge: '#E6D8B8',
  cellInk: '#4A3A28',
  empty: '#F5EAD0',
  emptyEdge: '#EADBB9',
  picked: '#F2B632',
  pickedEdge: '#D9A02A',
  held: '#4B9A38',
  fresh: '#E0483E',
  footShadow: '#6F452455',
  energyBack: '#5A4830',
  energyLow: '#E0483E',
  energyMid: '#F2B632',
  energyHigh: '#7CCB4E',
  buildTop: '#EFE3C4',
  buildLow: '#D9C99C',
  track: '#E9DEC6',
  trackFill: '#F2B632',
  trackDone: '#5DAE48',
  trackRing: '#5DAE4855',
  wash: '#FFF6D8',
  dust: ['#CDBB98', '#A58A70', '#E9DEC6'],
  spark: '#FFF3C8',
} as const

const pole = (d: string, w = 4.4) =>
  `<path d="${d}" stroke="#6F4524" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" stroke="#D29A5E" stroke-width="${w / 2}" stroke-linecap="round"/>`
const tool = (body: string, w = 25) =>
  `<svg width="${w}" height="${w}" viewBox="0 0 24 24">${body}</svg>`
const STEEL = 'fill="#C3CEDA" stroke="#57657A" stroke-width="1.500" stroke-linejoin="round"'

export const HOE = tool(
  `${pole('M5 21L17 5')}<path d="M12 3.500L20.500 3Q23 6 20.500 11L17 6.500Z" ${STEEL}/>`,
)
export const AXE = tool(
  `${pole('M6 22L15 4')}<path d="M12.500 3.500L17 5.800Q21.500 5.500 22.500 9.500Q19 14.500 14.500 13.500Q14.500 11 10.500 8.500Z" ${STEEL}/><path d="M20.500 7.500Q21 10 17.500 12" stroke="#fff" stroke-width="1.400" stroke-linecap="round" fill="none"/>`,
)
export const PICK = tool(
  `${pole('M5 22L15.500 7')}<path d="M5.500 4.500Q13 .5 18 5.500T21.500 18Q18.500 11 15.300 8.500T5.500 4.500Z" ${STEEL}/>`,
)
export const HAMMER = tool(
  `${pole('M5 21L14 10', 4.6)}<path d="M9 5L14 2L21 9L18 13Z" ${STEEL}/>`,
  26,
)
export const MOON = tool(
  '<path d="M20.500 14.800A9 9 0 0 1 9.200 3.500a9 9 0 1 0 11.300 11.300z" fill="#FFFFFF"/>',
  15,
)
export const TICK = tool(
  '<circle cx="12" cy="12" r="12" fill="#5DAE48"/><path d="M6.500 12.500l3.800 3.800L17.500 9" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/>',
  17,
)
export const ARROW =
  '<svg width="26" height="20" viewBox="0 0 26 20"><path d="M2 10h18M14 3l8 7-8 7" fill="none" stroke="#8A6238" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
