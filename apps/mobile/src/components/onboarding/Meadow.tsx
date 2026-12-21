import { StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Ellipse, G, Path, Circle } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { oc } from '../../theme/onboarding'

/** Dawn sky, sun, clouds and two rolling hills behind the sheep. Fills whatever it is placed in. */
export function Meadow() {
  const u = useDesignScale()
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={[oc.skyTop, oc.skyMid, oc.skyBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Svg style={styles.top} width={299 * u} height={300 * u} viewBox="0 0 299 300">
        <Circle cx={236} cy={86} r={26} fill={oc.sun} />
        <G fill={oc.cloud}>
          <Ellipse cx={56} cy={110} rx={30} ry={9} />
          <Ellipse cx={78} cy={102} rx={17} ry={9} />
          <Ellipse cx={206} cy={160} rx={24} ry={7} />
        </G>
      </Svg>
      <Svg style={[styles.top, { top: 330 * u }]} width={299 * u} height={317 * u} viewBox="0 0 299 317">
        <Path d="M-10 30Q70 -12 150 16T310 0V317H-10Z" fill={oc.hillFar} />
        <Path d="M-10 90Q90 50 190 80T310 66V317H-10Z" fill={oc.hillMid} />
      </Svg>
      {/* On a screen taller than the frame, the near hill keeps going. */}
      <View style={[styles.fill, { top: 647 * u - 1 }]} />
    </View>
  )
}

/** The front hill the sheep peeks over (drawn above the sheep). */
export function FrontHill() {
  const u = useDesignScale()
  return (
    <View style={[StyleSheet.absoluteFill, { top: 452 * u }]} pointerEvents="none">
      <Svg width={299 * u} height={195 * u} viewBox="0 0 299 195">
        <Path d="M-10 26Q70 -6 150 20T310 8V195H-10Z" fill={oc.hillNear} />
        <Path d="M-10 70Q90 44 190 66T310 56V195H-10Z" fill={oc.hillFront} />
        <Path
          d="M40 40l-3-9M46 38l1-10M232 30l3-9M238 32l-1-10"
          stroke={oc.grass}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </Svg>
      <View style={{ flex: 1, backgroundColor: oc.hillFront }} />
    </View>
  )
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 0 },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: oc.hillMid },
})
