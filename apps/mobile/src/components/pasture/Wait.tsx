import { StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { hudColors as c } from '../../theme/pasture/hud'
import { PASTURE_WAIT } from '../../theme/tab-bar'
import { useStage } from './stage'

/** Before the farm is known: its sky and grass, with the day and the coins still blank in their places (hud/Top). */
export function PastureWait() {
  const { u, top } = useStage()
  const chip = {
    position: 'absolute',
    top: (14 + top) * u,
    height: 26 * u,
    borderRadius: 99,
    backgroundColor: c.white,
    boxShadow: `0 ${2 * u}px 0 ${c.chipShade}`,
  } as const
  return (
    <LinearGradient
      testID="pasture-wait"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your pasture"
      colors={PASTURE_WAIT}
      locations={[0, 0.32, 0.32, 1]}
      style={StyleSheet.absoluteFill}
    >
      <StatusBar style="dark" />
      <View style={[chip, { left: 10 * u, width: 122 * u }]} />
      <View style={[chip, { right: 10 * u, width: 56 * u }]} />
    </LinearGradient>
  )
}
