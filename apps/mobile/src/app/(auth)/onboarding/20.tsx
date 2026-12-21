/**
 * 20 · Your sheep. Make your sheep: wool, face and cheeks, the gender button, a required name.
 * See docs/specs/onboarding.md → "20 · Your sheep".
 */
import { SheepCreator } from '../../../components/SheepCreator'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { setMyLook, useMyLook } from '../../../lib/look-store'

export default function YourSheep() {
  const { goNext } = useOnboardingNav()
  const look = useMyLook()
  return (
    <SheepCreator
      onboarding
      // A fresh install has the default name; the player must type their own.
      initial={look.name === 'Woolly' ? { ...look, name: '' } : look}
      onDone={(next) => {
        setMyLook(next) // saved on the device now, synced to the profile once the account exists (step 19)
        goNext()
      }}
    />
  )
}
