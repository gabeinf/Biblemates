/** Colors of the sky, land, town and weather (card 3). Colors inside the drawings stay with the drawings. */

/** Hour · top of the sky · bottom · tint laid over everything · stars · lamp glow. */
export const SKY_HOURS: [number, string, string, string, number, number][] = [
  [0, '#141B45', '#33407F', '#7682C6', 1, 1],
  [4.3, '#1B2456', '#46549A', '#7E8ACA', 1, 1],
  [5.4, '#4F62AE', '#F3A79B', '#C4B9E0', 0.4, 0.9],
  [6.5, '#7FA6DE', '#FFD3A0', '#FBE4DE', 0, 0.3],
  [7.8, '#84C4EA', '#F4F0D6', '#FFF6EA', 0, 0],
  [12, '#78C2EC', '#DDF1F2', '#FFFFFF', 0, 0],
  [16.5, '#7DBFE6', '#F3EBCB', '#FFFAEE', 0, 0],
  [18.2, '#7FA8DE', '#FFD28E', '#FFE7C4', 0, 0.3],
  [19.3, '#6C66B4', '#FFA47C', '#F0C8C8', 0.12, 0.85],
  [20.3, '#3C4189', '#BC7AA0', '#ACA4D6', 0.7, 1],
  [21.4, '#1B2456', '#46509A', '#8592D0', 1, 1],
  [24, '#141B45', '#33407F', '#7682C6', 1, 1],
]

/** Tree leaves and blossom by season, spring first. */
export const LEAVES: [string, string][] = [
  ['#5AA544', '#F6BBCB'],
  ['#4E9E3A', '#6DBB4A'],
  ['#D07A33', '#EDAE55'],
  ['#DDE8EF', '#FFFFFF'],
]
/** The land from top to bottom (and the last is the darkest tuft). */
export const GRASS = {
  autumn: ['#DCC47C', '#C6A95E', '#A98B48'],
  winter: ['#F3F7FA', '#E4EDF3', '#CFDDE7'],
  lateSummer: ['#CCD97A', '#A9C85A', '#8AB248'],
  dead: ['#C2B48A', '#AD9F74', '#8E8159'],
  rich: ['#B5D977', '#93C65A', '#79B048'],
  green: ['#BFD37C', '#A0C262', '#86AC4C'],
  dry: ['#C6CB86', '#B2BC6B', '#97A758'],
} satisfies Record<string, [string, string, string] | string[]>
export const TUFTS = {
  dead: '#8A774A',
  winter: '#B4C6D2',
  autumn: '#9A7A3A',
  green: '#7DB146',
  dry: '#A8A35A',
}
export const FLOWERS = ['#F27F9B', '#F5C842', '#fff', '#9A86EA']
export const DEAD_GRASS = ['#9C8850', '#B5A266', '#857142']

export const air = {
  white: '#FFFFFF',
  whiteSoft: '#FFFFFFB8',
  clear: '#FFFFFF00',
  wing: '#4A4668',
  petals: ['#F9C6D3', '#F3A9BD', '#FFFFFF'],
  leaves: ['#D9772E', '#E9A24A', '#B9542A'],
  snow: '#FFFFFF',
  firefly: '#FFF3A0',
  fireflyGlow: '#FFE46A',
  sparkle: '#FFF6C8',
  lamp: ['#FFD98ACC', '#FFB94A55', '#FFB94A00'],
  sunGlow: '#FFC46B',
}

/** The colors of the land's own small drawings. */
export const ART = {
  fenceOld: '#A98D68',
  fence: '#D6A763',
  postOld: '#8D7355',
  post: '#B27F45',
  cobbleLight: '#E6DAC0',
  cobble: '#CDBE9E',
  tableLeg: '#8A5E38',
  cloth: '#FFF8E8',
  clothEdge: '#D8C9A6',
  clothSide: '#E9DCC0',
  garland: '#6F4A24',
  lantern: '#FFD66B',
  pole: '#9A7448',
  square: '#DACBAA',
  squareEdge: '#B9A67E',
  roadPaved: '#EADFC4',
  road: '#D9BE8B',
  roadShade: '#B99A66',
}

export function cssColor(c: number[]) {
  'worklet'
  return `rgb(${c.map(Math.round).join(',')})`
}

/** Small still drawings: sun, moon, the two hill ranges, the closed board and Noa's note. */
export const SUN =
  '<svg width="70" height="70" viewBox="0 0 70 70"><circle cx="35" cy="35" r="33" fill="#FFF0A8" opacity=".3"/><circle cx="35" cy="35" r="19" fill="#FFE07A"/></svg>'
export const MOON =
  '<svg width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="21" fill="#FFF6D0" opacity=".16"/><circle cx="22" cy="22" r="14" fill="#FFF6D6"/><circle cx="17" cy="18" r="3" fill="#EADFB4"/><circle cx="26" cy="26" r="4" fill="#EADFB4"/></svg>'
export const HILL_FAR = `<svg width="420" height="280" viewBox="0 0 420 280"><path d="M0 178C50 178 78 146 140 154S226 190 288 172S372 148 420 148H422V280H0Z" fill="#A9C9A4"/><path d="M0 208C60 208 96 184 180 198S300 208 340 194S390 186 420 186H422V280H0Z" fill="#94BC86"/></svg>`
export const HILL_NEAR = `<svg width="560" height="290" viewBox="0 0 560 290"><path d="M0 226C80 226 120 202 230 222S400 208 460 216S520 220 560 220H562V290H0Z" fill="#83AF6C"/>${[
  [24, 226],
  [60, 218],
  [98, 214],
  [300, 224],
  [338, 220],
  [420, 214],
  [462, 216],
  [506, 222],
  [540, 226],
]
  .map(
    ([x, y], i) =>
      `<g transform="translate(${x} ${y}) scale(${0.75 + (i % 3) * 0.13})"><rect x="-2.500" y="-8" width="5" height="10" fill="#6B5238"/><path d="M0-42L13-6H-13Z" fill="${i % 2 ? '#5E9357' : '#6BA060'}"/></g>`,
  )
  .join('')}</svg>`
export const CLOSED_BOARD =
  '<svg width="30" height="32" viewBox="0 0 30 32"><path d="M15 2L5 12M15 2L25 12" stroke="#5A3322" stroke-width="1.700"/><circle cx="15" cy="2.500" r="1.800" fill="#5A3322"/><path d="M2 11H28V29H2Z" fill="#3F4A96" stroke="#5A3322" stroke-width="2" stroke-linejoin="round"/><path d="M18 14.500A6 6 0 1 0 20 24 7 7 0 0 1 18 14.500Z" fill="#FFF1C0"/><path d="M22 15l.8 1.700 1.700.8-1.700.8-.8 1.700-.8-1.700-1.700-.8 1.700-.8z" fill="#fff"/></svg>'
export const NOTE =
  '<svg width="16" height="18" viewBox="0 0 16 18"><path d="M1 2h14v14H1z" fill="#FFFBEF" stroke="#5A3322" stroke-width="1.400" transform="rotate(-4 8 9)"/><path d="M4 6h8M4 9h8M4 12h5" stroke="#C9B48A" stroke-width="1.400"/><circle cx="8" cy="2" r="2" fill="#D9584A"/></svg>'
