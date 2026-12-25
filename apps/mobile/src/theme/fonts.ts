import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_600SemiBold_Italic } from '@expo-google-fonts/rubik/600SemiBold_Italic'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { Rubik_800ExtraBold } from '@expo-google-fonts/rubik/800ExtraBold'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'

/**
 * Every weight the app draws with. The root layout loads them once, behind the splash: text is measured once, so a screen
 * laid out before its font would clip, and no screen should have to wait for one. A new weight goes here, nowhere else.
 */
export const FONTS = {
  Nunito_600SemiBold: require('../../assets/fonts/Nunito_600SemiBold.ttf'),
  Nunito_800ExtraBold: require('../../assets/fonts/Nunito_800ExtraBold.ttf'),
  Rubik_400Regular,
  Rubik_500Medium,
  Rubik_600SemiBold,
  Rubik_600SemiBold_Italic,
  Rubik_700Bold,
  Rubik_800ExtraBold,
  Rubik_800ExtraBold_Italic,
}
