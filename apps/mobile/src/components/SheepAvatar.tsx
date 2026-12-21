import { SvgXml } from 'react-native-svg'
import { ACCESSORY_SVG } from '../lib/sheep-accessory-art'
import { RINGS, SKINS, WOOLS, woolTones, type SheepLook } from '../lib/sheepLook'
import { sheepColors } from '../theme/sheep'

const INK = sheepColors.ink
const S = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`
const cloud = (cs: number[][], fill: string) =>
  cs
    .map(
      ([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="7"/>`,
    )
    .join('') +
  cs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('')
const lash = (x: number, m: number) => {
  const X = (u: number, v: number) =>
    `${(x - m * 3.9 + m * u * 1.5).toFixed(2)} ${(102.2 + v * 1.5).toFixed(2)}`
  return `<path d="M${X(0, 0.3)}C${X(-2, 0.1)} ${X(-3.8, -0.9)} ${X(-5.4, -3.1)}C${X(-3.4, -2.7)} ${X(-1.6, -2.2)} ${X(0.4, -1.4)}Z" fill="${INK}" stroke="${INK}" stroke-width=".5" stroke-linejoin="round"/>`
}

/** The sheep's head and shoulders as an SVG string in the lab's 200x200 box (same art as the lab's `SA.svg`, trimmed to what the app offers). */
export function sheepSvg(look: SheepLook, viewBox = '26 20 148 148'): string {
  const wool = WOOLS.find((w) => w.id === look.wool)!.hex
  const { swirl } = woolTones(wool)
  const skin = SKINS.find((s) => s.id === look.skin)!.hex
  const ear = `#${darken(skin)}`
  const blush =
    look.blush === 'none'
      ? ''
      : `<ellipse cx="68" cy="124" rx="9" ry="6" fill="${sheepColors.blush[look.blush]}" opacity=".75"/><ellipse cx="132" cy="124" rx="9" ry="6" fill="${sheepColors.blush[look.blush]}" opacity=".75"/>`
  const acc = (k: 'hat' | 'glasses' | 'neck', id: string) =>
    id === 'none' ? '' : (ACCESSORY_SVG[k][id] ?? '')
  const inner =
    cloud(
      [
        [58, 172, 30],
        [100, 176, 34],
        [142, 172, 30],
        [78, 150, 28],
        [122, 150, 28],
        [100, 146, 30],
      ],
      wool,
    ) +
    `<g ${S}><ellipse cx="50" cy="114" rx="22" ry="11" transform="rotate(-20 50 114)" fill="${ear}"/><ellipse cx="150" cy="114" rx="22" ry="11" transform="rotate(20 150 114)" fill="${ear}"/></g>` +
    `<ellipse cx="100" cy="112" rx="48" ry="39" fill="${skin}" ${S}/>` +
    cloud(
      [
        [60, 92, 16],
        [72, 74, 20],
        [96, 66, 22],
        [124, 72, 20],
        [140, 90, 16],
      ],
      wool,
    ) +
    `<path d="M82 74q7-6 15-3M118 80q6-5 13-2" fill="none" stroke="#${swirl}" stroke-width="3" stroke-linecap="round"/>` +
    blush +
    `<ellipse cx="80" cy="106" rx="5.6" ry="7.56" fill="${INK}"/><ellipse cx="120" cy="106" rx="5.6" ry="7.56" fill="${INK}"/>` +
    (look.lashes ? lash(80, 1) + lash(120, -1) : '') +
    `<path d="M93 124q7 7 14 0" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    acc('glasses', look.glasses) +
    acc('neck', look.neck) +
    acc('hat', look.hat)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${inner}</svg>`
}

const darken = (hex: string) =>
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.8)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')

/** Small sheep head for avatars, Circle member chips and the pasture. Same look data as the Rive sheep. */
export function SheepAvatar({ look, size = 40 }: { look: SheepLook; size?: number }) {
  return (
    <SvgXml
      xml={sheepSvg(look)}
      width={size}
      height={size}
      accessibilityLabel={`${look.name}, a sheep`}
      testID="sheep-avatar"
    />
  )
}

/** Backdrop colour of the creator's ring. */
export const ringColor = (id: SheepLook['ring']) => RINGS.find((r) => r.id === id)!.hex
