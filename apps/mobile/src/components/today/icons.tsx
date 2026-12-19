import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg'
import { tc, ti } from '../../theme/today'

/** Icons from the Today reference (today.wire.js, icons-and-nav.js, today.template.html), as react-native-svg. */

export function Check({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 12.5l4.5 4.5L19 7" />
    </Svg>
  )
}

export function Heart({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 21S2.5 15 2.5 8.5A5 5 0 0 1 12 6a5 5 0 0 1 9.5 2.5C21.5 15 12 21 12 21z" fill={ti.xEF6F6C} />
      <Circle cx={7.5} cy={8} r={1.7} fill={tc.white} opacity={0.7} />
    </Svg>
  )
}

/** The sheep head on the path marker. */
export function Face({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Ellipse cx={3.5} cy={13} rx={3.5} ry={2.2} fill={ti.xA96F4E} />
      <Ellipse cx={20.5} cy={13} rx={3.5} ry={2.2} fill={ti.xA96F4E} />
      <Ellipse cx={12} cy={14} rx={8} ry={7.5} fill={ti.xDDA987} />
      <Path d="M4 11C1 5 7 1 12 3c6-2 11 2 8 8-3-2-13-2-16 0z" fill={ti.xFFFDF8} stroke={ti.xE8DCCB} />
      <Circle cx={9} cy={14} r={1.4} fill={ti.x2A1C14} />
      <Circle cx={15} cy={14} r={1.4} fill={ti.x2A1C14} />
      <Path d="M10.5 18q1.5 1.5 3 0" fill="none" stroke={ti.x2A1C14} strokeWidth={1.2} strokeLinecap="round" />
    </Svg>
  )
}

export function Sunrise({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tc.white} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 5v4M4.5 10.5l2 2M19.5 10.5l-2 2" />
    </Svg>
  )
}

export function Sun({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={tc.white} stroke={tc.white} strokeWidth={2} strokeLinecap="round">
      <Circle cx={12} cy={12} r={4.5} />
      <Path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2 2M16.7 16.7l2 2M18.7 5.3l-2 2M7.3 16.7l-2 2" fill="none" />
    </Svg>
  )
}

export function Moon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={tc.white}>
      <Path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
    </Svg>
  )
}

export function CalendarIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={tc.white} stroke={tc.calendarInk} strokeWidth={2}>
      <Rect x={3} y={4} width={18} height={17} rx={4} />
      <Path d="M7 10h10M8 15h5" />
    </Svg>
  )
}

export function Sliders({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tc.white} strokeWidth={2.4} strokeLinecap="round">
      <Path d="M3 6h18M3 12h18M3 18h18" />
      <Circle cx={9} cy={6} r={2.5} fill={tc.sliderDot} />
      <Circle cx={16} cy={12} r={2.5} fill={tc.sliderDot} />
      <Circle cx={8} cy={18} r={2.5} fill={tc.sliderDot} />
    </Svg>
  )
}

/** The three-bar menu icon (23 x 17). */
export function MenuBars({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 23 17">
      <G fill={tc.menu} stroke={tc.menuEdge} strokeWidth={1}>
        <Rect x={0.5} y={0.5} width={22} height={4} rx={2} />
        <Rect x={0.5} y={6.5} width={22} height={4} rx={2} />
        <Rect x={0.5} y={12.5} width={22} height={4} rx={2} />
      </G>
    </Svg>
  )
}

/** Weather glyphs for the heart strip, in WEATHER order (Sunny, Partly cloudy, Cloudy, Rainy, Stormy). */
export function WeatherIcon({ k, size }: { k: number; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {k === 0 && (
        <>
          <Circle cx={12} cy={12} r={5} fill={ti.xFFD75E} />
          <G stroke={ti.xF2A93B} strokeWidth={2} strokeLinecap="round">
            <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
          </G>
        </>
      )}
      {k === 1 && (
        <>
          <Circle cx={9} cy={9} r={4.5} fill={ti.xFFD75E} />
          <Path d="M8 19a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 19z" fill={tc.white} stroke={ti.x9BB0C4} strokeWidth={1.5} />
        </>
      )}
      {k === 2 && (
        <Path d="M6 19a4.5 4.5 0 0 1 .6-9 6 6 0 0 1 11.4 1.8A3.6 3.6 0 0 1 17.5 19z" fill={ti.xE4EAF0} stroke={ti.x9BB0C4} strokeWidth={1.5} />
      )}
      {k === 3 && (
        <>
          <Path d="M6 14a4.5 4.5 0 0 1 .6-9 6 6 0 0 1 11.4 1.8A3.6 3.6 0 0 1 17.5 14z" fill={ti.xCBD6E2} stroke={ti.x8CA2B8} strokeWidth={1.5} />
          <G stroke={ti.x5AA5D8} strokeWidth={2} strokeLinecap="round">
            <Path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3" />
          </G>
        </>
      )}
      {k === 4 && (
        <>
          <Path d="M6 13a4.5 4.5 0 0 1 .6-9 6 6 0 0 1 11.4 1.8A3.6 3.6 0 0 1 17.5 13z" fill={ti.x9AA6BC} stroke={ti.x6E7A92} strokeWidth={1.5} />
          <Path d="M13 13l-3 4h3l-2 5 5-7h-3l2-2z" fill={ti.xFFD75E} stroke={ti.xC99A1E} strokeWidth={1} strokeLinejoin="round" />
        </>
      )}
    </Svg>
  )
}
