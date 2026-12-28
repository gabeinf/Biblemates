import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { qc } from '../../theme/quests'

/** Icons from the Quests reference (reference/icons-and-nav.js), as react-native-svg. `size` is the rendered height in px. */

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
    <Svg width={size} height={size} viewBox="0 0 24 24" strokeLinejoin="round">
      <Path
        d="M11 3c.7 0 1 .6 1.300 1.800 1 4.200 2.200 5.400 6.400 6.400 1.200.3 1.800.6 1.800 1.300s-.6 1-1.800 1.300c-4.200 1-5.400 2.200-6.400 6.400-.3 1.200-.6 1.800-1.300 1.800s-1-.6-1.300-1.800c-1-4.200-2.200-5.400-6.400-6.400C2.100 13.500 1.500 13.200 1.500 12.500s.6-1 1.8-1.3c4.200-1 5.400-2.2 6.4-6.400C10 3.600 10.300 3 11 3z"
        fill={qc.yellow}
      />
      <Path
        d="M20.500 12.500c0 .7-.6 1-1.8 1.3-4.200 1-5.4 2.2-6.400 6.400-.3 1.200-.6 1.8-1.3 1.8-.3-5 1.500-8 9.500-9.500z"
        fill={qc.sparkShade}
      />
      <Path
        d="M11 3c.7 0 1 .6 1.300 1.800 1 4.200 2.200 5.400 6.400 6.400 1.200.3 1.800.6 1.800 1.300s-.6 1-1.800 1.300c-4.200 1-5.400 2.200-6.400 6.400-.3 1.200-.6 1.800-1.300 1.800s-1-.6-1.300-1.800c-1-4.200-2.200-5.400-6.400-6.400C2.100 13.500 1.500 13.200 1.500 12.500s.6-1 1.8-1.3c4.200-1 5.400-2.2 6.4-6.400C10 3.600 10.300 3 11 3z"
        fill="none"
        stroke={qc.sparkEdge}
        strokeWidth={1.4}
      />
      <Path
        d="M7 11.800q2.4-1.1 3.300-3.600"
        fill="none"
        stroke={qc.white}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <Path
        d="M19.500 1.500q.5 2.5 3 3-2.5.5-3 3-.5-2.5-3-3 2.5-.5 3-3z"
        fill={qc.yellow}
        stroke={qc.sparkEdge}
        strokeWidth={1}
      />
    </Svg>
  )
}

export function Book({ size }: { size: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <Path
        d="M1.5 7q0-1.400 1.400-1.400h18.200q1.400 0 1.400 1.400v12.200q0 1.400-1.500 1.200-4.500-.7-7.300 1.200-1.7 1-3.400 0-2.800-1.900-7.300-1.2-1.500.2-1.500-1.200z"
        fill={qc.bookCover}
        stroke={qc.bookCoverEdge}
        strokeWidth={1.3}
      />
      <Path
        d="M12 6.200C10 3.800 6.600 3.200 3.800 4.200v13.400c3-.7 6.200 0 8.200 1.900z"
        fill={qc.bookPage}
        stroke={qc.bookInk}
        strokeWidth={1.3}
      />
      <Path
        d="M12 6.200c2-2.400 5.4-3 8.2-2v13.400c-3-.7-6.200 0-8.2 1.900z"
        fill={qc.pageShade}
        stroke={qc.bookInk}
        strokeWidth={1.3}
      />
      <Path
        d="M6 8q2-.4 3.800.6M6 11q2-.4 3.800.6M6 14q2-.4 3.800.6M14.200 8.600q1.800-1 3.800-.6M14.200 11.600q1.800-1 3.800-.6"
        fill="none"
        stroke={qc.sparkEdge}
        strokeWidth={1}
      />
    </Svg>
  )
}

/** Two hands pressed together, thumbs in front, in soft sleeves. */
export function Pray({ size }: { size: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <G stroke={qc.blueEdge} strokeWidth={1.3}>
        <Path
          d="M7.200 14.600L11.800 18l-3.300 4.200q-.7.8-1.600.2l-4-3q-.9-.7-.2-1.600z"
          fill={qc.blue}
        />
        <Path
          d="M16.800 14.600L12.200 18l3.300 4.200q.7.8 1.6.2l4-3q.9-.7.2-1.600z"
          fill={qc.blueEdge}
        />
      </G>
      <G stroke={qc.handEdge} strokeWidth={1.3}>
        <Path
          d="M12 2C10.800.9 9.500 1.700 9.300 3.400L8.700 7.800 7.100 10.800q-.9 1.900 0 3.900L12 18.300z"
          fill={qc.prayHand}
        />
        <Path
          d="M12 2c1.200-1.1 2.500-.3 2.700 1.4l.6 4.4 1.6 3q.9 1.9 0 3.9L12 18.300z"
          fill={qc.handShade}
        />
        <Path d="M11.800 9.600q-2 1-2.1 4.800M12.200 9.600q2 1 2.1 4.8" fill="none" />
      </G>
      <G stroke={qc.blueEdge} strokeWidth={3}>
        <Path d="M7 14.900l4.3 3.200M17 14.900l-4.3 3.2" />
      </G>
      <Path d="M7 14.900l4.3 3.200M17 14.900l-4.3 3.2" stroke={qc.bookPage} strokeWidth={1.4} />
      <Path d="M10.400 4l-.5 3.4" stroke={qc.white} strokeWidth={1} opacity={0.8} />
    </Svg>
  )
}

export function Flame({ size }: { size: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <Path
        d="M12 1.800c1.400 3.8 7.200 6.6 7.200 12.6a7.2 7.6 0 0 1-14.4 0c0-3 1.3-5 3.200-6.800.2 1.8 1 3 2.2 3.4C9.200 7.600 10 4 12 1.800z"
        fill={qc.flameOrange}
      />
      <Path
        d="M12 1.800c1.4 3.8 7.2 6.6 7.2 12.6 0 4.2-3.2 7.600-7.2 7.6 7-3.5 5.500-12 0-20.200z"
        fill={qc.flameShade}
      />
      <Path
        d="M12 1.800c1.400 3.8 7.2 6.6 7.2 12.6a7.2 7.6 0 0 1-14.4 0c0-3 1.3-5 3.2-6.8.2 1.8 1 3 2.2 3.4C9.200 7.600 10 4 12 1.800z"
        fill="none"
        stroke={qc.flameEdge}
        strokeWidth={1.4}
      />
      <Path
        d="M11.800 11.500c.6 2.3 3.6 3.5 3.6 6.3a3.500 3.400 0 0 1-7 0c0-2.3 2.6-3.5 3.400-6.300z"
        fill={qc.yellow}
      />
      <Path d="M7.200 14q0-1.6 1-2.8" fill="none" stroke={qc.star} strokeWidth={1.3} />
    </Svg>
  )
}

export function Crate({ u = 1 }: { u?: number }) {
  return (
    <Svg
      width={27.6 * u}
      height={25.3 * u}
      viewBox="0 0 28 26"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <G stroke={qc.crateStrap} strokeWidth={1.6}>
        <Rect x={3} y={9} width={22} height={15.5} rx={3} fill={qc.crateBody} />
        <Path d="M19 10h3q2 0 2 2v9.500q0 2-2 2h-3z" fill={qc.basketWeave} stroke="none" />
        <Path d="M3.5 17h21M8 12v12M20 12v12" fill="none" />
        <Rect x={1.5} y={5} width={25} height={7} rx={3} fill={qc.crateLid} />
        <Rect x={11} y={9.5} width={6} height={6.5} rx={2} fill={qc.gold} strokeWidth={1.4} />
      </G>
      <Path d="M4.500 7.500h9" stroke={qc.bookPage} strokeWidth={1.4} />
    </Svg>
  )
}

export function Basket({ u = 1 }: { u?: number }) {
  return (
    <Svg
      width={52 * u}
      height={50 * u}
      viewBox="0 0 52 50"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <Path d="M12 23C12 6 40 6 40 23" fill="none" stroke={qc.basketStroke} strokeWidth={7} />
      <Path d="M12 23C12 6 40 6 40 23" fill="none" stroke={qc.basketBody} strokeWidth={3} />
      <Path d="M6 25h40l-4.5 19q-1 4-5 4h-21q-4 0-5-4z" fill={qc.basketBody} />
      <Path d="M34 25h12l-4.5 19q-1 4-5 4H32q4-9 2-23z" fill={qc.basketWeave} />
      <Path
        d="M9 34h34M11 41h30M18 29l2 17M26 29v17M34 29l-2 17"
        fill="none"
        stroke={qc.crateStrap}
        strokeWidth={1.8}
      />
      <Path
        d="M6 25h40l-4.5 19q-1 4-5 4h-21q-4 0-5-4z"
        fill="none"
        stroke={qc.basketStroke}
        strokeWidth={2.6}
      />
      <Rect
        x={3}
        y={20}
        width={46}
        height={9}
        rx={4.5}
        fill={qc.crateLid}
        stroke={qc.basketStroke}
        strokeWidth={2.6}
      />
      <Path d="M8 23.500h17" stroke={qc.bookPage} strokeWidth={2} />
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
/** One sky from the top edge of the screen (`above` the header, reference px) down to the hill; its grid fades out on the way. */
export function NightSky({ u, above }: { u: number; above: number }) {
  const lines = Array.from({ length: Math.ceil((above + 60) / 14) }, (_, i) => 56 - i * 14)
  return (
    <Svg
      width={299 * u}
      height={(above + 190) * u}
      viewBox={`0 ${-above} 299 ${above + 190}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id="qsky" x1={0} y1={-above} x2={0} y2={120} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor={qc.skyTop} />
          <Stop offset={1} stopColor={qc.night} />
        </LinearGradient>
        <LinearGradient id="qgrid" x1={0} y1={-above} x2={0} y2={64} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor={qc.skyGrid} />
          <Stop offset={1} stopColor={qc.skyGrid} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect y={-above} width={299} height={above + 190} fill="url(#qsky)" />
      <Path
        d={
          lines.map((y) => `M0 ${y}h299`).join('') +
          [25, 75, 125, 175, 225, 275].map((x) => `M${x} ${-above}V64`).join('')
        }
        stroke="url(#qgrid)"
        strokeWidth={1}
      />
      <G fill={qc.star}>
        <Path d="M262 38l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" />
        <Circle cx={166} cy={26} r={2} />
        <Circle cx={214} cy={20} r={2.5} />
        <Circle cx={150} cy={62} r={2} />
        <Circle cx={192} cy={52} r={1.8} />
      </G>
      <Path d="M0 128 Q75 104 150 124 T299 116 V190 H0Z" fill={qc.hill} />
    </Svg>
  )
}
