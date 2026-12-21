/**
 * 7 · Make your sheep. Wool, face and cheeks, the gender button and a required name.
 * See docs/specs/onboarding.md → "7 · Make your sheep".
 */
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'
import { SheepCreator } from '../../../components/SheepCreator'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { setMyLook, useMyLook } from '../../../lib/look-store'

export default function YourSheep() {
  const { goNext } = useOnboardingNav()
  const look = useMyLook()
  const insets = useSafeAreaInsets()
  return (
    // The layout's header already took the safe area; the creator would add it a second time.
    <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0, bottom: 0 }}>
      <SheepCreator
        onboarding
        // A fresh install has the default name; the player must type their own.
        initial={look.name === 'Woolly' ? { ...look, name: '' } : look}
        onDone={(next) => {
          setMyLook(next) // saved on the device now, synced to the profile once the account exists (step 8)
          goNext()
        }}
      />
    </SafeAreaInsetsContext.Provider>
  )
}
