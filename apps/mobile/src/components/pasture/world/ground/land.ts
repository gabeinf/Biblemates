/** The design's `world()`: both places' land and everything on it that never changes by the hour, as one drawing. */
import { COLS, GY, PA, scenery, TH, TOWN, TW } from '@biblemates/pasture'
import { ART, DEAD_GRASS, FLOWERS, GRASS, LEAVES, TUFTS } from '../../../../theme/pasture/ground'

export type Land = { ch: number; barn: number; wellok: number; season: number }

const WW = TW * COLS
export const LAND_WIDTH = WW + 72
export const LAND_HEIGHT = 647

/** Town props. x = center for trees and homes, left edge for pots; y = ground. */
const HOME9 = [249, 572]
/** The second family’s home. */
export const HOME13 = [372, 572]
const TREES = [
  [266, 450, 0.55],
  [452, 454, 0.55],
  [14, 508, 0.5],
  [56, 548, 0.62],
  [176, 574, 0.6],
  [318, 606, 0.62],
  [434, 596, 0.6],
  [22, 628, 0.6],
  [272, 640, 0.55],
]
const POTS = [
  [9, 459],
  [119, 468],
  [423, 472],
  [195, 573],
  [281, 573],
  [10, 375],
  [204, 325],
  [381, 347],
  [263, 392],
]
export const LAMPS = [
  [0.9 * TW, 318],
  [10 * TW, 318],
  [14.4 * TW, 316],
  [8.7 * TW, 428],
]
const FENCE_TREES = [
  [1.5, 0.5],
  [8.8, 0.5],
  [13.3, 0.55],
  [19, 0.55],
  [24, 0.5],
  [27.5, 0.6],
  [33, 0.5],
  [37, 0.55],
  [41.5, 0.5],
  [46, 0.6],
  [50, 0.5],
  [54, 0.5],
  [59.8, 0.5],
  [63.5, 0.6],
  [67, 0.5],
  [75.8, 0.5],
  [79.5, 0.6],
]

const DRAWN = PA.D as unknown as Record<string, { art: string }>
const inner = (s: string) => s.replace(/<svg[^>]*>|<\/svg>/g, '')

export function landSvg({ ch, barn, wellok, season }: Land): string {
  const dead = !barn,
    s9 = dead ? -1 : season,
    leaves = LEAVES[s9] ?? [],
    g =
      s9 === 2
        ? GRASS.autumn
        : s9 === 3
          ? GRASS.winter
          : s9 === 1 && ch >= 2
            ? GRASS.lateSummer
            : dead
              ? GRASS.dead
              : ch >= 4
                ? GRASS.rich
                : ch >= 2
                  ? GRASS.green
                  : GRASS.dry
  const tree = (x: number, y: number, k: number) => scenery.tree(x, y, k, leaves[0], leaves[1])
  let r = 31
  const rnd = () => {
    r = (r * 9301 + 49297) % 233280
    return r / 233280
  }
  const T0 = TOWN * TW
  let tufts = ''
  for (let i = 0; i < 520; i++) {
    const x = T0 + 20 + rnd() * (WW - T0 - 20),
      y = 200 + rnd() * 430
    if (y > 244 && y < 274) continue
    tufts += scenery.tuft(
      x,
      y,
      0.45 + rnd() * 0.3,
      rnd() < 0.5
        ? g[2]
        : dead
          ? TUFTS.dead
          : s9 === 3
            ? TUFTS.winter
            : s9 === 2
              ? TUFTS.autumn
              : ch > 1
                ? TUFTS.green
                : TUFTS.dry,
    )
  }
  let flowers = ''
  const count =
    dead || s9 === 3
      ? 0
      : Math.round([0, 40, 150, 250, 360, 460][ch] * (s9 === 0 ? 1.6 : s9 === 2 ? 0.35 : 1))
  for (let i = 0; i < count; i++)
    flowers += `<circle cx="${(T0 + rnd() * (WW - T0)).toFixed(0)}" cy="${(200 + rnd() * 430).toFixed(0)}" r="1.300" fill="${FLOWERS[i % 4]}"/>`
  const wildTree = (x: number, y: number, k: number) =>
    dead || (ch < 2 && !wellok && (x | 0) % 2)
      ? `<g transform="translate(${x - 24 * k * 1.25} ${y - 54 * k * 1.25}) scale(${k * 1.25})">${inner(PA.deadTree((x | 0) % 2))}</g>`
      : tree(x, y, k)
  if (dead)
    for (let i = 0; i < 230; i++) {
      const x = T0 + 20 + rnd() * (LAND_WIDTH - T0 - 30),
        y = 208 + rnd() * 420
      if (y > 244 && y < 274) continue
      const h = 5 + rnd() * 7
      tufts += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q-1-${(h * 0.6).toFixed(1)}-4-${h.toFixed(1)}M${(x + 1).toFixed(0)} ${y.toFixed(0)}v-${(h + 2).toFixed(1)}M${(x + 2).toFixed(0)} ${y.toFixed(0)}q1-${(h * 0.6).toFixed(1)} 5-${(h * 0.9).toFixed(1)}" stroke="${DEAD_GRASS[i % 3]}" stroke-width="1.300" stroke-linecap="round" fill="none"/>`
    }
  const fence = (a: number, b: number, y: number, bad: boolean) => {
    let o = ''
    for (let x = a; x <= b; x += 20) {
      const broken = bad && ((x - a) / 20) % 6 === 3,
        c = bad ? ART.fenceOld : ART.fence
      if (x + 20 <= b)
        o += broken
          ? `<rect x="${x + 2}" y="${y - 7}" width="17" height="2.400" rx="1" fill="${c}" transform="rotate(24 ${x} ${y})"/>`
          : `<path d="M${x} ${y - 10}h20M${x} ${y - 5}h20" stroke="${c}" stroke-width="2.400"/>`
      o += `<rect x="${x - 1.7}" y="${y - 14}" width="3.400" height="15" rx="1" fill="${bad ? ART.postOld : ART.post}"/>`
    }
    return o
  }
  const road = GY + 2.5 * TH
  /* the square: cobbles, four shops along the back, fountain, homes in front */
  let cobbles = ''
  for (let i = 0; i < 150; i++) {
    const x = 8 + rnd() * (T0 - 20),
      y = 268 + rnd() * 120
    cobbles += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(4 + rnd() * 3).toFixed(1)}" ry="${(2.2 + rnd() * 1.3).toFixed(1)}" fill="${rnd() < 0.5 ? ART.cobbleLight : ART.cobble}"/>`
  }
  const table =
    ch >= 5
      ? `<g transform="translate(${11.3 * TW} 372) scale(.62)"><path d="M-66 4V22M66 4V22M0 4V22" stroke="${ART.tableLeg}" stroke-width="5"/><path d="M-72-6H72L78 6H-78Z" fill="${ART.cloth}" stroke="${ART.clothEdge}" stroke-width="1.500"/><path d="M-78 6H78V10H-78Z" fill="${ART.clothSide}"/>${['wheat', 'grapes', 'pomegranate', 'melon', 'fig'].map((k, i) => `<g transform="translate(${-62 + i * 26} -26) scale(.6)">${inner(PA.produce(k, 40))}</g>`).join('')}<path d="M-78-62Q0-34 78-62" stroke="${ART.garland}" stroke-width="2" fill="none"/>${[-50, -18, 18, 50].map((x) => `<rect x="${x - 4}" y="${-46 + Math.abs(x) * -0.14}" width="8" height="10" rx="3" fill="${ART.lantern}" stroke="${ART.garland}"/>`).join('')}<path d="M-78-64V20M78-64V20" stroke="${ART.pole}" stroke-width="4"/></g>`
      : ''
  const home = (x: number, y: number, k: number, shut: boolean) =>
    shut
      ? `<g filter="url(#pdull)">${scenery.cottage(x, y, 0.8, k)}</g>`
      : scenery.cottage(x, y, 0.8, k)
  const town = `<path d="M0 262Q0 252 14 252H${T0 - 6}Q${T0 + 22} 252 ${T0 + 14} 268V372Q${T0 + 4} 398 ${T0 - 60} 396H60Q0 398 0 372Z" fill="${ART.square}"/><path d="M0 390Q0 398 60 396H${T0 - 60}Q${T0 + 4} 398 ${T0 + 14} 372V376Q${T0 + 4} 403 ${T0 - 60} 401H60Q0 403 0 396Z" fill="${ART.squareEdge}"/>${cobbles}<path d="M${4 * TW} 396V492M${4 * TW} 492H${15 * TW}M${11 * TW} 396V492" stroke="${ART.square}" stroke-width="16" stroke-linecap="round"/>${home(2.2 * TW, 458, 0, false)}${home(HOME13[0], HOME13[1], 0, ch < 3)}${TREES.map(([x, y, k]) => tree(x, y, k)).join('')}${home(HOME9[0], HOME9[1], 1, ch < 3)}${scenery.hay(428, 534, 0.7)}${POTS.map(([x, y]) => `<g transform="translate(${x} ${y - 24.8}) scale(.8)">${DRAWN.flowers.art}</g>`).join('')}${LAMPS.map(([x, y]) => scenery.lamp(x, y, 0.62)).join('')}${[
    [1.3, 330],
    [8.2, 342],
  ]
    .map(([c, y]) => `<g transform="translate(${c * TW} ${y}) scale(1.050)">${DRAWN.bench.art}</g>`)
    .join(
      '',
    )}${table}<path d="M${T0 - 40} ${road}H${T0 + 30}" stroke="${ch >= 4 ? ART.roadPaved : ART.road}" stroke-width="15" stroke-linecap="round"/><g transform="translate(${15.7 * TW} ${road - 1})">${PA.arch(ch >= 4)}</g>`
  const waves = Array.from(
    { length: Math.ceil(LAND_WIDTH / 280) },
    (_, i) => `q70 ${i % 2 ? 8 : -9} 140 ${i % 2 ? 3 : -3}t140 ${i % 2 ? 1 : -1}`,
  ).join('')
  return `<svg width="${LAND_WIDTH}" height="${LAND_HEIGHT}" viewBox="0 0 ${LAND_WIDTH} ${LAND_HEIGHT}"><defs><linearGradient id="pgd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset=".4" stop-color="${g[1]}"/><stop offset="1" stop-color="${g[2]}"/></linearGradient></defs><path d="M0 192${waves}V647H0Z" fill="url(#pgd)"/><rect y="646" width="${LAND_WIDTH}" height="90" fill="${g[2]}"/>${fence(T0 + 30, LAND_WIDTH, 203, ch < 2)}${FENCE_TREES.map(([c, k]) => (c < 17 ? tree : wildTree)(c * TW, 199, k)).join('')}<path d="M${T0} ${road + 1}H${LAND_WIDTH}" stroke="${ART.roadShade}" stroke-width="18" opacity=".45"/><path d="M${T0} ${road}${Array.from({ length: Math.ceil((LAND_WIDTH - T0) / 112) }, () => 'q28 -3 56 0t56 0').join('')}" stroke="${ch >= 4 ? ART.roadPaved : ART.road}" stroke-width="15" fill="none"/><g transform="translate(${18.3 * TW} ${road - 1})">${PA.arch(ch >= 4)}</g>${town}${tufts}${flowers}</svg>`
}

/** The bottom color, for phones that show more than the drawing. */
export const landBase = (svg: string) => /<rect y="646"[^>]*fill="([^"]+)"/.exec(svg)![1]

/** For still pictures: a shape's `opacity` becomes paint alpha, or the kit opens a full-screen layer for it every frame. */
export const flat = (svg: string) =>
  svg.replace(/ opacity="([\d.]+)"(?=[^<>]*\/>)/g, ' fill-opacity="$1" stroke-opacity="$1"')
