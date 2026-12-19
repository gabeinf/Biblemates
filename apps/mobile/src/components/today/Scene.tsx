import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg'
import { tc, ti } from '../../theme/today'

/** Pine positions [x, y, scale] from reference/pines.js. Only the side trees (x < 110 or x > 205), back to front. */
const PINES = (
  [
    [18, 190, 0.95],
    [58, 152, 0.8],
    [88, 186, 1],
    [124, 148, 0.75],
    [158, 156, 0.8],
    [190, 146, 0.7],
    [222, 190, 1.02],
    [258, 158, 0.82],
    [286, 188, 0.95],
  ] as const
)
  .filter(([x]) => x < 110 || x > 205)
  .sort((a, b) => a[1] - b[1])

/** The valley: dusk sky, sun, two ridges, meadow, grass lip, left-edge stream and the side pines. 299 x 647 reference px. */
export function Scene({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 299 647" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={tc.skyTop} />
          <Stop offset="0.55" stopColor={tc.skyMid} />
          <Stop offset="1" stopColor={tc.skyLow} />
        </LinearGradient>
        <RadialGradient id="glow" cx="0.5" cy="0.78" r="0.5">
          <Stop offset="0" stopColor={tc.glow} stopOpacity={0.8} />
          <Stop offset="1" stopColor={tc.glow} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={tc.grassTop} />
          <Stop offset="0.55" stopColor={tc.grassMid} />
          <Stop offset="1" stopColor={tc.meadow} />
        </LinearGradient>
      </Defs>
      <Rect width={299} height={170} fill="url(#sky)" />
      <Rect width={299} height={170} fill="url(#glow)" />
      <G fill={tc.star} opacity={0.9}>
        <Circle cx={40} cy={30} r={1.4} />
        <Circle cx={96} cy={18} r={1.1} />
        <Circle cx={214} cy={24} r={1.3} />
        <Circle cx={262} cy={50} r={1.1} />
      </G>
      <Circle cx={150} cy={126} r={15} fill={tc.sun} opacity={0.95} />
      <Path d="M-10 96 Q40 62 84 92 Q120 112 150 132 Q182 108 222 76 Q262 50 310 84 V170 H-10Z" fill={tc.ridgeBack} />
      <Path d="M-10 118 Q30 84 70 108 Q110 128 150 142 Q196 124 232 100 Q270 78 310 106 V176 H-10Z" fill={tc.ridgeFront} />
      <Rect y={146} width={299} height={501} fill="url(#grass)" />
      <Path d="M-10 146 Q40 128 90 146 Q130 160 150 150 Q170 160 210 146 Q260 128 310 146 V170 H-10Z" fill={tc.grassLip} />
      <Path d="M146 150 Q108 158 62 180 Q22 200 -6 236 L-6 262 L58 262 Q66 218 106 192 Q150 170 162 150Z" fill={tc.stream} opacity={0.85} />
      <Path
        d="M152 153 Q112 164 70 190 Q34 212 20 258"
        fill="none"
        stroke={tc.white}
        strokeWidth={1.5}
        strokeLinecap="round"
        opacity={0.55}
        strokeDasharray="2 6"
      />
      {PINES.map(([x, y, s]) => (
        <G key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
          <Ellipse cy={1} rx={17} ry={4} fill={ti.x0002} />
          <Rect x={-4.5} y={-15} width={9} height={16} rx={3} fill={tc.pineTrunk} />
          <Path d="M0-78L17-52H9L24-31H13L29-10H-29L-13-31H-24L-9-52H-17Z" fill={tc.pine} stroke={tc.pine} strokeWidth={5} strokeLinejoin="round" />
          <Path d="M0-78L17-52H9L24-31H13L29-10H0Z" fill={tc.pineDark} />
        </G>
      ))}
    </Svg>
  )
}
