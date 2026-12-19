import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg'
import { qc } from '../../theme/quests'

/** Icons from the Quests reference (reference/icons-and-nav.js), as react-native-svg. `size` is the rendered height in px. */

export function Almond({ size }: { size: number }) {
  return (
    <Svg
      width={Math.round(size * 0.72)}
      height={size}
      viewBox="0 0 24 34"
      accessibilityLabel="Seed"
    >
      <Path
        d="M12 1.5C18 8 23 18 21 26c-1 5-5 6.5-9 6.5S4 31 3 26C1 18 6 8 12 1.5z"
        fill={qc.almond}
      />
      <Path
        d="M12 1.5C18 8 23 18 21 26c-.6 3-2.6 4.6-5 5.6 3.6-6 3-18-4-30z"
        fill={qc.almondShade}
      />
      <G fill={qc.almondHi}>
        <Ellipse cx={8.5} cy={17} rx={2.1} ry={7.5} opacity={0.9} />
        <Ellipse cx={14} cy={19} rx={1.6} ry={5.5} opacity={0.7} />
        <Ellipse cx={10} cy={28} rx={3} ry={1.8} opacity={0.65} />
        <Ellipse cx={11} cy={6.5} rx={1.3} ry={2.6} opacity={0.7} />
      </G>
      <Path
        d="M12 1.5C18 8 23 18 21 26c-1 5-5 6.5-9 6.5S4 31 3 26C1 18 6 8 12 1.5z"
        fill="none"
        stroke={qc.almondLine}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function Arrow({ size }: { size: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={qc.arrow}
      strokeWidth={3.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M4 12h15M13 6l6 6-6 6" />
    </Svg>
  )
}

/** The green scalloped check that replaces a finished quest's tile. */
export function CheckBadge({ size }: { size: number }) {
  // flexShrink 0: the badge (42) is bigger than its 32 tile and must not be squashed to fit it.
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" style={{ flexShrink: 0 }}>
      <Path
        fill={qc.doneText}
        d="M24 2l6 4 7-1 3 7 6 4-2 8 2 8-6 4-3 7-7-1-6 4-6-4-7 1-3-7-6-4 2-8-2-8 6-4 3-7 7 1z"
      />
      <Path
        d="M15 24.5l6 6 12-13"
        fill="none"
        stroke={qc.white}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function Spark({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M11 2l2.5 7.5L21 12l-7.5 2.5L11 22l-2.5-7.5L1 12l7.5-2.5z" fill={qc.yellow} />
      <Circle cx={20} cy={4} r={2.5} fill={qc.white} />
    </Svg>
  )
}

export function Book({ size }: { size: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke={qc.bookInk}
      strokeWidth={1.6}
      strokeLinejoin="round"
    >
      <Path
        d="M3 6c3-1.5 6-1.5 9 1 3-2.5 6-2.5 9-1v13c-3-1.5-6-1.5-9 1-3-2.5-6-2.5-9-1z"
        fill={qc.bookPage}
      />
      <Path d="M12 7v13" />
    </Svg>
  )
}

export function Pray({ size }: { size: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={qc.prayHand}
      stroke={qc.basketStroke}
      strokeWidth={1.5}
      strokeLinejoin="round"
    >
      <Path d="M11 2C8 6 6.5 10 7.5 16L11 19.5z" />
      <Path d="M13 2c3 4 4.5 8 3.5 14L13 19.5z" />
      <Path d="M4 17l3.5-1.5L11 19.5V23H7zM20 17l-3.5-1.5-3.5 4V23h4z" fill={qc.blue} />
    </Svg>
  )
}

export function Flame({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2c1 4 6 6.5 6 12a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6 .3 1.8 1 2.8 2 3.2C11 8.5 10.5 5 12 2z"
        fill={qc.flameOrange}
      />
      <Path
        d="M12 12c.8 2 3 3 3 5.2a3 3 0 0 1-6 0c0-1.5 1-2.5 1.8-3.5.4.8.8 1 1.2 1-.2-1 0-1.8 0-2.7z"
        fill={qc.yellow}
      />
    </Svg>
  )
}

export function Crate({ u = 1 }: { u?: number }) {
  return (
    <Svg width={27.6 * u} height={25.3 * u} viewBox="0 0 28 26">
      <Rect
        x={2}
        y={8}
        width={24}
        height={16}
        rx={3}
        fill={qc.crateBody}
        stroke={qc.white}
        strokeWidth={2}
      />
      <Rect x={2} y={8} width={24} height={5} rx={2} fill={qc.crateLid} />
      <Path d="M14 13v11" stroke={qc.crateStrap} strokeWidth={2} />
      <Rect x={11} y={14} width={6} height={4} rx={1} fill={qc.gold} />
    </Svg>
  )
}

export function Basket({ u = 1 }: { u?: number }) {
  return (
    <Svg width={52 * u} height={50 * u} viewBox="0 0 52 50">
      <Path
        d="M12 22C12 8 40 8 40 22"
        fill="none"
        stroke={qc.basketStroke}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <Path
        d="M4 21h44l-5 25a3 3 0 0 1-3 2.5H12a3 3 0 0 1-3-2.5z"
        fill={qc.basketBody}
        stroke={qc.basketStroke}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <Path d="M8 29h36M10 37h32" stroke={qc.basketStroke} strokeWidth={2} />
      <Path d="M17 21l3 26M26 21v27M35 21l-3 26" stroke={qc.basketWeave} strokeWidth={2} />
    </Svg>
  )
}

export function Clock({ size = 12 }: { size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={qc.white}
      stroke={qc.black}
      strokeWidth={2.5}
      strokeLinecap="round"
    >
      <Circle cx={12} cy={12} r={11} />
      <Path d="M12 6v6l4 2" fill="none" />
    </Svg>
  )
}

/** The night sky behind the sheep (299 x 190 reference frame). */
export function NightSky({ width, height }: { width: number; height: number }) {
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 299 190"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Rect width={299} height={190} fill={qc.night} />
      <Rect width={299} height={40} fill={qc.skyTop} />
      <Path
        d="M0 14h299M0 28h299M25 0v40M75 0v40M125 0v40M175 0v40M225 0v40M275 0v40"
        stroke={qc.skyGrid}
        strokeWidth={1}
      />
      <G fill={qc.star}>
        <Path d="M262 38l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" />
        <Circle cx={130} cy={22} r={2} />
        <Circle cx={214} cy={20} r={2.5} />
        <Circle cx={60} cy={74} r={2} />
        <Circle cx={120} cy={60} r={1.8} />
      </G>
      <Path d="M0 128 Q75 104 150 124 T299 116 V190 H0Z" fill={qc.hill} />
    </Svg>
  )
}
