import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg'
import type { PlanIcon } from '../../lib/plans'
import { Heart } from '../today/icons'
import { Book, Pray, Spark } from '../quests/icons'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

/** Icons and scenes from the Study lab (study-templates.html and icons-and-nav.js), as react-native-svg. */

export function PlanGlyph({ kind, size }: { kind: PlanIcon; size: number }) {
  if (kind === 'book') return <Book size={size} />
  if (kind === 'pray') return <Pray size={size} />
  if (kind === 'heart') return <Heart size={size} />
  return <Spark size={size} />
}

export const Back = ({ size, color = qc.text }: { size: number; color?: string }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={3}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M15 5l-7 7 7 7" />
  </Svg>
)

export const Chev = ({ size, color = sc.rowValue }: { size: number; color?: string }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={3}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M9 5l7 7-7 7" />
  </Svg>
)

export const SearchIcon = ({ size }: { size: number }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={sc.muted}
    strokeWidth={2.6}
    strokeLinecap="round"
  >
    <Circle cx={11} cy={11} r={6.5} />
    <Path d="M16 16l5 5" />
  </Svg>
)

export const Check = ({ size }: { size: number }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={qc.white}
    strokeWidth={4.2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M5 13l4 4L19 7" />
  </Svg>
)

export const Bell = ({ size }: { size: number }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={qc.bookInk}
    strokeWidth={2.2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z" />
    <Path d="M10 21h4" />
  </Svg>
)

export const Gear = ({ size }: { size: number }) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={qc.bookInk}
    strokeWidth={2.2}
    strokeLinecap="round"
  >
    <Circle cx={12} cy={12} r={3} />
    <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
  </Svg>
)

/** The navy plan cover with its gold bookmark and star (46 x 60). */
export function Cover({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 46 60">
      <Rect width={46} height={60} rx={8} fill={sc.cover} />
      <Rect
        x={1}
        y={1}
        width={44}
        height={58}
        rx={7}
        fill="none"
        stroke={sc.scene.coverEdge}
        strokeWidth={2}
      />
      <Path d="M32 0h8v15l-4-3.75L32 15z" fill={qc.gold} />
      <Path
        transform="translate(12 22)"
        d="M12 2l2.6 6 6.4.6-4.9 4.2 1.5 6.3L12 15.8l-5.6 3.3 1.5-6.3L3 8.6 9.4 8z"
        fill={qc.star}
      />
    </Svg>
  )
}

/** The Study header: sky, sun, clouds, two hills and the lectern with the open book (299 x 190). */
export function StudyScene({ width, height }: { width: number; height: number }) {
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 299 190"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id="studySky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor={sc.scene.skyTop} />
          <Stop offset={0.6} stopColor={sc.scene.skyMid} />
          <Stop offset={1} stopColor={sc.scene.skyLow} />
        </LinearGradient>
        <RadialGradient id="studyGlow" cx="0.5" cy="0.5" r="0.5">
          <Stop offset={0} stopColor={sc.scene.glow} stopOpacity={0.9} />
          <Stop offset={1} stopColor={sc.scene.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={299} height={190} fill="url(#studySky)" />
      <Circle cx={214} cy={40} r={34} fill="url(#studyGlow)" />
      <Circle cx={214} cy={40} r={15} fill={sc.scene.glow} />
      <G fill={sc.scene.cloud} opacity={0.85}>
        <Ellipse cx={120} cy={46} rx={22} ry={7} />
        <Ellipse cx={134} cy={41} rx={14} ry={6} />
        <Ellipse cx={262} cy={86} rx={18} ry={6} />
      </G>
      <Path d="M0 128Q60 100 130 120T299 108V190H0Z" fill={sc.scene.hillFar} />
      <Path d="M0 152Q90 128 180 146T299 138V190H0Z" fill={sc.scene.hillNear} />
      <G transform="translate(58 118)">
        <Ellipse cx={0} cy={44} rx={30} ry={6} fill={sc.scene.shadow} />
        <Rect x={-14} y={26} width={28} height={18} rx={4} fill={sc.scene.stand} />
        <Ellipse cx={0} cy={26} rx={18} ry={5} fill={sc.scene.standTop} />
        <Ellipse cx={0} cy={8} rx={30} ry={16} fill={sc.scene.light} opacity={0.55} />
        <Path
          d="M-26 6Q-13 -1 0 5V24Q-13 18 -26 24Z"
          fill={sc.scene.pageLeft}
          stroke={sc.scene.pageEdge}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
        <Path
          d="M26 6Q13 -1 0 5V24Q13 18 26 24Z"
          fill={sc.scene.pageRight}
          stroke={sc.scene.pageEdge}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
        <Path
          d="M-21 11Q-13 8 -5 11M-21 15Q-13 12 -5 15M-21 19Q-13 16 -5 19M5 11Q13 8 21 11M5 15Q13 12 21 15M5 19Q13 16 21 19"
          stroke={sc.scene.pageEdge}
          strokeWidth={1}
          strokeLinecap="round"
          fill="none"
        />
        <Path d="M0 5V24" stroke={sc.scene.pageEdge} strokeWidth={1.4} />
        <Path d="M-4 -1v9l2.5-2 2.5 2V-1z" fill={sc.scene.ribbon} />
      </G>
    </Svg>
  )
}

/** The Plan detail header: indigo night with a few stars (299 x 170). */
export function PlanScene({ width, height }: { width: number; height: number }) {
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 299 170"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Rect width={299} height={170} fill={sc.cover} />
      <Rect width={299} height={40} fill={qc.skyTop} />
      <Path d="M0 40H299M60 0V40M120 0V40M180 0V40M240 0V40" stroke={qc.skyGrid} strokeWidth={1} />
      <G fill={qc.star}>
        <Circle cx={30} cy={70} r={1.5} />
        <Circle cx={240} cy={22} r={1.8} />
        <Circle cx={276} cy={64} r={1.4} />
        <Circle cx={140} cy={84} r={1.3} />
        <Path d="M268 104l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" />
      </G>
      <Path d="M0 136Q75 114 150 132T299 124V170H0Z" fill={qc.hill} />
    </Svg>
  )
}

/** The round green check on a finished card (the lab's `.ok`, 30 x 30). */
export const DoneMark = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 30 30">
    <Circle cx={15} cy={15} r={14} fill={sc.green} />
    <Path
      d="M8.5 15.5l4.5 4.5 8.5-9"
      fill="none"
      stroke={qc.white}
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)
