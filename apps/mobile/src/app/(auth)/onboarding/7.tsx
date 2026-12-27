/**
 * 7 · Make your sheep. A fresh creator always starts as Woolly (cream wool, tan face, pink cheeks, no accessories, no
 * lashes) with an empty name; only wool, face and cheeks change, and a name is required.
 * See docs/specs/onboarding.md → "7 · Make your sheep".
 */
import { SheepCreator } from '../../../components/SheepCreator'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { setMyLook } from '../../../lib/look-store'
import { DEFAULT_LOOK, type SheepLook } from '../../../lib/sheepLook'

/** The look made earlier in this session, so back from step 8 keeps it. A new session starts from Woolly again. */
let chosen: SheepLook | null = null
const WOOLLY: SheepLook = { ...DEFAULT_LOOK, name: '' }

export default function YourSheep() {
  const { goNext } = useOnboardingNav()
  return (
    <SheepCreator
      haveAccount
      initial={chosen ?? WOOLLY}
      onDone={(next) => {
        chosen = next
        setMyLook(next) // saved on the device now, synced to the profile once the account exists (step 12)
        goNext()
      }}
    />
  )
}
