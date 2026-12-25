/** Colors and drawings of the six shops and our story (card 8). */
import { PA } from '@biblemates/pasture'
import type { ShopKey } from '../../components/pasture/store'

export const shopColors = {
  white: '#FFFFFF',
  whiteSoft: '#ffffff80',
  cardEdge: '#00000014',
  chip: '#000000a0',
  lineShadow: '#0008',
  text: '#3D3226',
  sub: '#8A7A62',
  note: '#7A6A54',
  soft: '#7A6C56',
  head: '#A0845A',
  wood: '#8A6238',
  brown: '#6B3F1C',
  buy: '#5DAE48',
  buyEdge: '#438832',
  off: '#E4DCCB',
  offEdge: '#CDC3AE',
  offText: '#8F836C',
  late: '#C8553D',
  second: '#F1E3C6',
  secondEdge: '#DCC79C',
  secondText: '#6F4524',
  fact: '#F6EBD3',
  field: '#FFFBF2',
  fieldEdge: '#E4D3AE',
  placeholder: '#B9A98A',
  dot: '#E9DEC6',
  night: '#6C7BD9',
  done: '#5DAE48',
  now: '#F6C443',
  nowEdge: '#E3B02E',
  nowText: '#5B3F0E',
  barTrack: '#EFE6D2',
  barFill: '#F2B632',
  eaten: '#4F7F33',
  needBg: '#F9E4DC',
  needText: '#A94A34',
  readyBg: '#E4F1D8',
  readyText: '#3F7A2E',
  coopSky: '#CDE8F2',
  coopGrass: '#A9C96A',
  henBg: '#FBEFD8',
  orderBg: '#FBEFD8',
  marketBg: '#E3F0CC',
  clothesBg: '#E4F2EE',
  mirror: '#CFE9F7',
  mirrorEdge: '#D29A5E',
  /** An item of a later chapter: only its shape. */
  shape: '#B9CFC9',
  detailGrab: '#00000022',
} as const

export const toolBg = { can: '#DCEBF5', sharp: '#E9EDF0', wide: '#F1E6D4', spout: '#D7F0E8' }

const MOON = (w: number, c: string) =>
  `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="${c}"><path d="M20.500 14.800A9 9 0 0 1 9.200 3.500a9 9 0 1 0 11.300 11.300z"/></svg>`
const HOE =
  '<svg width="25" height="25" viewBox="0 0 24 24"><path d="M5 21L17 5" stroke="#6F4524" stroke-width="4.400" stroke-linecap="round"/><path d="M5 21L17 5" stroke="#D29A5E" stroke-width="2.200" stroke-linecap="round"/><path d="M12 3.500L20.500 3Q23 6 20.500 11L17 6.500Z" fill="#C3CEDA" stroke="#57657A" stroke-width="1.500" stroke-linejoin="round"/></svg>'
const AXE =
  '<svg width="25" height="25" viewBox="0 0 24 24"><path d="M6 22L15 4" stroke="#6F4524" stroke-width="4.400" stroke-linecap="round"/><path d="M6 22L15 4" stroke="#D29A5E" stroke-width="2.200" stroke-linecap="round"/><path d="M12.500 3.500L17 5.800Q21.500 5.500 22.500 9.500Q19 14.500 14.500 13.500Q14.500 11 10.500 8.500Z" fill="#C3CEDA" stroke="#57657A" stroke-width="1.500" stroke-linejoin="round"/><path d="M20.500 7.500Q21 10 17.500 12" stroke="#fff" stroke-width="1.400" stroke-linecap="round" fill="none"/></svg>'
const CAN =
  '<svg width="27" height="25" viewBox="0 0 28 25"><path d="M10 10Q10 3 16 3T22 9" fill="none" stroke="#57657A" stroke-width="2.200"/><path d="M9 13L3 7M1.500 9L5 5" stroke="#57657A" stroke-width="2.400" stroke-linecap="round"/><path d="M8 9.500H24L22.500 22H9.500Z" fill="#8FC7EA" stroke="#57657A" stroke-width="1.800" stroke-linejoin="round"/><path d="M12 13l.5 5" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
const WIDE =
  '<svg width="25" height="25" viewBox="0 0 24 24"><path d="M12 23V8" stroke="#6F4524" stroke-width="4.200" stroke-linecap="round"/><path d="M12 23V8" stroke="#D29A5E" stroke-width="2" stroke-linecap="round"/><path d="M2 3H22V9H2Z" fill="#C3CEDA" stroke="#57657A" stroke-width="1.500" stroke-linejoin="round"/></svg>'

export const shopIcons = {
  /** A flame asleep in a drop of ice. */
  freeze: `<svg width="40" height="40" viewBox="0 0 40 40"><path d="M20 3C28 11 34 17 34 24.500A14 13 0 0 1 6 24.500C6 17 12 11 20 3Z" fill="#BFE3F5" stroke="#4E7F9E" stroke-width="1.800" stroke-linejoin="round"/><path d="M20.500 14C25 19 27 21.500 27 26A7 6.500 0 0 1 13 26C13 23 14.500 21.500 16 20 16.500 22 17.500 22.500 18.500 22.500 18 19 18.500 16.500 20.500 14Z" fill="#F29A3D" stroke="#B0601C" stroke-width="1.400" stroke-linejoin="round"/><path d="M11.500 20Q13 15.500 16 12.500" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`,
  mound:
    '<svg width="112" height="27" viewBox="0 0 112 27"><ellipse cx="56" cy="13.500" rx="56" ry="13.500" fill="#A87A4A"/></svg>',
  moon: MOON(9, '#8A93D8'),
  moonBig: MOON(12, '#8A93D8'),
  moonDot: MOON(9, '#fff'),
  lock: '<svg width="12" height="13" viewBox="0 0 24 26"><rect x="3" y="11" width="18" height="13" rx="3.500" fill="#8F836C"/><path d="M7 11V8a5 5 0 0 1 10 0v3" stroke="#8F836C" stroke-width="3" fill="none"/></svg>',
  ok: (w: number) =>
    `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7"/></svg>`,
  tools: { can: CAN, sharp: AXE, wide: WIDE, spout: CAN },
  soil: '<svg width="299" height="46" viewBox="0 0 299 46"><path d="M0 14Q150-10 299 14V46H0Z" fill="#A87A4A"/><path d="M40 20Q150 4 260 20M20 30Q150 14 280 30" stroke="#8A5F35" stroke-width="2.500" fill="none" stroke-linecap="round"/></svg>',
}

type Look = { w: string; b: string; l: string; f: string; g: string; p: string }
const LOOK: Partial<Record<ShopKey, Look>> = {
  carp: { w: '#9A6B40', b: '#6B4526', l: '#B07F50', f: '#E8CB93', g: '#C9A05A', p: '#F3EAD6' },
  smith: { w: '#5C6874', b: '#3B4651', l: '#75828E', f: '#8B949B', g: '#6B757D', p: '#E4E8EA' },
  bakery: { w: '#E08E77', b: '#B5604E', l: '#EDAA96', f: '#F6D9A8', g: '#D9AE6C', p: '#FBEBD6' },
  market: { w: '#6B4A86', b: '#4A3162', l: '#8464A0', f: '#B9A2D6', g: '#8F74B2', p: '#EFE6F6' },
  tailor: { w: '#3F8F86', b: '#28605C', l: '#5DA69D', f: '#E9CFA0', g: '#C4A062', p: '#E3F1ED' },
}
export const shopLook = (k: ShopKey, night: boolean): Look =>
  LOOK[k] ?? {
    w: night ? '#6B3A2C' : '#94533A',
    b: night ? '#43231C' : '#653427',
    l: night ? '#5A3025' : '#7E4531',
    f: '#E2B65A',
    g: '#BD8E33',
    p: '#F4E4C5',
  }

function shelf(k: ShopKey) {
  if (k === 'smith')
    return `<g transform="translate(22 139)"><g transform="translate(6 -14) scale(1.050)">${HOE}</g><g transform="translate(36 -13)">${CAN}</g><g transform="translate(66 -10)"><path d="M4 22V2M-2 2h12" stroke="#C3CEDA" stroke-width="4" stroke-linecap="round"/></g></g>`
  if (k === 'bakery')
    return `<g transform="translate(26 140)">${[8, 32, 56, 80]
      .map(
        (x, i) =>
          `<path d="M${x - 8} 14Q${x - 8}-2 ${x} -2T${x + 12} 14Z" fill="${i % 2 ? '#E3AE62' : '#D9964A'}" stroke="#8E5D31" stroke-width="1.600"/>`,
      )
      .join('')}</g>`
  if (k === 'market')
    return `<g transform="translate(20 130)">${['flowers', 'lantern', 'scarecrow', 'bench']
      .map(
        (d, i) => `<g transform="translate(${i * 31} -8)">${(PA.D[d] as { art?: string }).art}</g>`,
      )
      .join('')}</g>`
  if (k === 'tailor')
    return `<g transform="translate(20 122)">${(
      [
        ['#8B5BB5', '#C9A6E6'],
        ['#F6C443', '#FCE3A0'],
        ['#D96C86', '#F0A3B5'],
      ] as const
    )
      .map(
        ([a, b], i) =>
          `<g transform="translate(${i * 15} ${i % 2 ? 0 : 3})"><path d="M0 4V32H12V4Z" fill="${a}" stroke="#5A3322" stroke-width="1.600"/><path d="M4 8V29" stroke="${b}" stroke-width="2" stroke-linecap="round"/><ellipse cx="6" cy="4" rx="6" ry="2.600" fill="${b}" stroke="#5A3322" stroke-width="1.600"/><circle cx="6" cy="4" r="1" fill="#5A3322"/></g>`,
      )
      .join(
        '',
      )}<path d="M66 35V20M58 35H74" stroke="#6F4524" stroke-width="3" stroke-linecap="round"/><ellipse cx="66" cy="18" rx="15" ry="4" fill="#E8C36A" stroke="#5A3322" stroke-width="1.600"/><path d="M57 17Q57 5 66 5T75 17Z" fill="#F0D283" stroke="#5A3322" stroke-width="1.600"/><path d="M57.500 14Q66 17.500 74.500 14" stroke="#D9534A" stroke-width="3" fill="none"/><path d="M104 35V28M95 35H113" stroke="#6F4524" stroke-width="3" stroke-linecap="round"/><path d="M95 2Q104 8 113 2L109 13 115 28H93L99 13Z" fill="#6C7BD9" stroke="#5A3322" stroke-width="1.600" stroke-linejoin="round"/><path d="M98.500 13.500Q104 16 109.500 13.500" stroke="#F6C443" stroke-width="2.400" fill="none"/></g>`
  return ''
}

/** The back wall of a shop, 299 x 190. */
export function shopWall(k: ShopKey, night: boolean, sky: { top: string; low: string }) {
  const z = shopLook(k, night)
  const herbs =
    k === 'barn' || k === 'story'
      ? (['wheat', 'flax'] as const)
          .map(
            (id, i) =>
              `<g transform="translate(${i ? 296 : 202} 80) scale(.62) rotate(180)">${String(PA.plant(id, 3)).replace(/pa-grow/g, '')}</g>`,
          )
          .join('')
      : ''
  return `<svg width="299" height="190" viewBox="0 0 299 190"><defs><linearGradient id="pwn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky.top}"/><stop offset="1" stop-color="${sky.low}"/></linearGradient><radialGradient id="plg"><stop offset="0" stop-color="#FFE29AD9"/><stop offset="1" stop-color="#FFC65A00"/></radialGradient></defs><rect width="299" height="190" fill="${z.w}"/><rect width="299" height="40" fill="${z.b}"/><g fill="none" stroke="${z.l}" stroke-width="1.200"><path d="M0 14h299M0 28h299M25 0v40M75 0v40M125 0v40M175 0v40M225 0v40M275 0v40"/><path d="M38 40V190M112 40V190M150 40V190M264 40V190" opacity=".8"/></g><rect x="206" y="46" width="56" height="48" rx="6" fill="url(#pwn)" stroke="#E9CFA0" stroke-width="4"/>${night ? '<circle cx="247" cy="60" r="5" fill="#FFF6D6"/><circle cx="218" cy="58" r="1.200" fill="#fff"/><circle cx="228" cy="68" r="1" fill="#fff"/>' : '<circle cx="247" cy="62" r="7" fill="#FFE07A"/>'}<path d="M234 46V94M206 70H262" fill="none" stroke="#E9CFA0" stroke-width="3"/><g transform="translate(150 40)"><circle cy="30" r="40" fill="url(#plg)"/><path d="M0 0V18" stroke="#3B2116" stroke-width="2"/><rect x="-7" y="18" width="14" height="17" rx="4" fill="#FFD66B" stroke="#3B2116" stroke-width="2.200"/><path d="M-8 18H8M-7 35H7" stroke="#3B2116" stroke-width="3" stroke-linecap="round"/></g>${herbs}<path d="M0 140Q75 116 150 136T299 128V190H0Z" fill="${z.f}"/><g stroke="${z.g}" stroke-width="1.600" stroke-linecap="round" fill="none"><path d="M12 146l14-5M40 138l12 3M70 142l14-6M104 146l10-5M30 154l12-3M128 148l12-4M170 150l9-4"/></g>${shelf(k)}</svg>`
}
