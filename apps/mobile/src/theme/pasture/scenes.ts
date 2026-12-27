/** Colors and drawings of the cart ride, the night and good morning (card 12). */
import { scenery } from '@biblemates/pasture'

export const sceneColors = {
  sunGlow: '#FFF0A859',
  sun: '#FFE07A',
  star: '#FFFFFF',
  dark: '#141B45',
  grassTop: '#A5C868',
  grassLow: '#86AC4C',
  lamp: ['#FFD98Acc', '#FFB84D44', '#FFB84D00'],
  card: '#FFFBF2',
  cardEdge: '#0002',
  dots: '#CDB98C',
  tip: '#6A5A44',
  dawn: ['#7E8FD0', '#FFC79E', '#FFE3B0'],
  ray: '#FFFFFF38',
  hillBack: '#A9C96A',
  hillFront: '#93B957',
  sub: '#5B3F0E',
  list: '#FFFFFF',
  listEdge: '#00000018',
  ink: '#3D3226',
  rule: '#E9DFC4',
}

export const MOON_SMALL =
  '<svg width="38" height="38" viewBox="0 0 24 24" fill="#FFF3C4"><path d="M20.500 14.800A9 9 0 0 1 9.200 3.500a9 9 0 1 0 11.300 11.300z"/></svg>'

export const RAYS = Array.from({ length: 12 }, (_, i) => {
  const at = (a: number) =>
    `${(150 + 520 * Math.cos(a)).toFixed(0)} ${(250 + 520 * Math.sin(a)).toFixed(0)}`
  return `M150 250L${at((i * Math.PI) / 6)}L${at((i * Math.PI) / 6 + 0.2)}z`
}).join('')
export const HILL_BACK = 'M0 268Q80 244 160 260T299 252V647H0Z'
export const HILL_FRONT = 'M0 330Q90 306 180 322T299 316V647H0Z'

/** Leaves and blossom by season, spring first. */
const LEAVES = [
  ['#5AA544', '#F6BBCB'],
  ['#4E9E3A', '#6DBB4A'],
  ['#D07A33', '#EDAE55'],
  ['#DDE8EF', '#FFFFFF'],
]
/** Each strip repeats every this much. */
export const STRIP = 598
const svg = (h: number, body: string) =>
  `<svg width="${STRIP}" height="${h}" viewBox="0 0 ${STRIP} ${h}">${body}</svg>`
const times = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join('')

/** The scenery of the road, far to near: where each strip sits and how long one length of it takes. */
export function roadside(season: number) {
  const trees = (n: number, y: number, k: number, seed: number) =>
    times(n, (i) =>
      scenery.tree(
        20 + (i * STRIP) / n + ((i * seed) % 26),
        y + ((i * 7) % 9),
        k + (i % 3) * 0.08,
        ...(LEAVES[season] as [string, string]),
      ),
    )
  return [
    {
      y: 170,
      ms: 26000,
      svg: svg(
        200,
        '<path d="M0 120Q75 60 150 100T299 90T448 104T598 120V200H0Z" fill="#A9C9A4"/><path d="M0 150Q100 104 200 140T400 128T598 150V200H0Z" fill="#94BC86"/>',
      ),
    },
    { y: 242, ms: 11000, svg: svg(150, trees(9, 96, 0.62, 17)) },
    { y: 262, ms: 6500, svg: svg(120, trees(5, 104, 1.05, 31)) },
    {
      y: 348,
      ms: 4200,
      svg: svg(
        40,
        times(
          15,
          (i) =>
            `<path d="M${i * 40} 14h40M${i * 40} 24h40" stroke="#D6A763" stroke-width="5"/><rect x="${i * 40 - 4}" y="4" width="8" height="34" rx="2" fill="#B27F45"/>`,
        ),
      ),
    },
    {
      y: 384,
      ms: 3400,
      svg: svg(
        70,
        `<rect width="598" height="70" fill="#D9BE8B"/><rect width="598" height="6" fill="#C5A871"/>${times(40, (i) => `<ellipse cx="${(i * 97) % STRIP}" cy="${14 + ((i * 23) % 50)}" rx="${3 + (i % 4)}" ry="${1.5 + (i % 2)}" fill="${i % 2 ? '#C9AC76' : '#E8D3A4'}"/>`)}`,
      ),
    },
  ]
}
