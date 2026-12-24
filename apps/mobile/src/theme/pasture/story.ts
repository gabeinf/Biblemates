/** Colors and icons of the story, the talk card and the guide (card 9). */
export const storyColors = {
  shade: ['#0E1230CC', '#0E123000', '#0E123000', '#0E1230D9'],
  shadeDeep: ['#0E1230CC', '#0E123080', '#0E123099', '#0E1230D9'],
  white: '#FFFFFF',
  textShadow: '#00000090',
  card: '#FFFBF2',
  cardEdge: '#D8C9A6',
  ink: '#3D3226',
  name: '#3F8F86',
  next: '#B79E70',
  skip: '#00000066',
  chip: '#FFFFFF24',
  confetti: ['#F6C443', '#5DAE48', '#E98BA6', '#6F9DEB', '#FFFFFF'],
  talkDim: '#1E1A3066',
  talkPaper: '#FBF4E4',
  verseEdge: '#E4D9BF',
  closeEdge: '#00000033',
  dashed: '#FFFFFF',
} as const

/** The header of a talk: top band, sky, lines, ground. */
const TALK: Record<string, [string, string, string, string]> = {
  beav: ['#3F5E3A', '#5E8F5A', '#74A56F', '#D9B27A'],
  sheep: ['#262E72', '#3F4A96', '#4A56A8', '#6FA352'],
  dk: ['#653427', '#94533A', '#7E4531', '#E2B65A'],
  hen: ['#B5604E', '#E08E77', '#C9786A', '#F6D9A8'],
  kid: ['#3B4651', '#5C6874', '#75828E', '#8FA878'],
  hare: ['#4A3162', '#6B4A86', '#8464A0', '#B9A2D6'],
  duck: ['#1F5A78', '#3C8BB0', '#5AA5C8', '#6FA352'],
}
export const talkHeader = (kind: string) => {
  const [band, sky, lines, ground] = TALK[kind] ?? TALK.sheep!
  return `<svg width="299" height="190" viewBox="0 0 299 190"><rect width="299" height="190" fill="${sky}"/><rect width="299" height="40" fill="${band}"/><g stroke="${lines}" stroke-width="1.200"><path d="M0 14h299M0 28h299M25 0v40M75 0v40M125 0v40M175 0v40M225 0v40M275 0v40"/></g><path d="M0 128Q75 106 150 124T299 116V190H0Z" fill="${ground}"/><g fill="#FFE07A"><path d="M266 40l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" transform="translate(-22 -6) scale(.72)"/><circle cx="128" cy="22" r="2"/><circle cx="236" cy="20" r="2.500"/></g></svg>`
}

const svg = (w: number, h: number, box: string, body: string) =>
  `<svg width="${w}" height="${h}" viewBox="${box}">${body}</svg>`
const handle = (d: string, a = 4.4, b = 2.2) =>
  `<path d="${d}" stroke="#6F4524" stroke-width="${a}" stroke-linecap="round"/><path d="${d}" stroke="#D29A5E" stroke-width="${b}" stroke-linecap="round"/>`
const steel = 'fill="#C3CEDA" stroke="#57657A" stroke-linejoin="round"'

export const storyIcons = {
  axe: svg(
    25,
    25,
    '0 0 24 24',
    `${handle('M6 22L15 4')}<path d="M12.500 3.500L17 5.800Q21.500 5.500 22.500 9.500Q19 14.500 14.500 13.500Q14.500 11 10.500 8.500Z" ${steel} stroke-width="1.500"/>`,
  ),
  hoe: svg(
    25,
    25,
    '0 0 24 24',
    `${handle('M5 21L17 5')}<path d="M12 3.500L20.500 3Q23 6 20.500 11L17 6.500Z" ${steel} stroke-width="1.500"/>`,
  ),
  hammer: svg(
    26,
    26,
    '0 0 24 24',
    `${handle('M5 21L14 10', 4.6, 2.3)}<path d="M9 5L14 2L21 9L18 13Z" ${steel} stroke-width="1.600"/>`,
  ),
  moon: svg(
    24,
    24,
    '0 0 24 24',
    '<path d="M20.500 14.800A9 9 0 0 1 9.200 3.500a9 9 0 1 0 11.300 11.300z" fill="#8A93D8"/>',
  ),
  drop: svg(
    24,
    24,
    '0 0 24 24',
    '<path d="M12 2C18 9.500 20 13 20 16a8 8 0 0 1-16 0c0-3 2-6.500 8-14z" fill="#5AB0E6"/><path d="M8.500 15.500a4 4 0 0 0 3 3.500" stroke="#fff" stroke-width="2.200" stroke-linecap="round" fill="none"/>',
  ),
  close: svg(
    11,
    11,
    '0 0 24 24',
    '<path d="M5 5l14 14M19 5L5 19" fill="none" stroke="#6B5238" stroke-width="4.200" stroke-linecap="round"/>',
  ),
  pointer: svg(
    26,
    30,
    '0 0 26 30',
    '<path d="M9 2h8v13h7L13 28 2 15h7z" fill="#F6C443" stroke="#5B3F0E" stroke-width="2.200" stroke-linejoin="round"/>',
  ),
}

/** A verse is set in italic. */
export const VERSE_FONT = 'Rubik_600SemiBold_Italic'
