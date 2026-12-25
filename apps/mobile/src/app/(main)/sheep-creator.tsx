import { Closet, useCloset } from '../../components/Closet'
import { useLeave } from '../../hooks/use-leave'

/** The closet by itself: from Profile, and from Today when there is no going into the house. Synced by useLookSync. */
export default function ClosetScreen() {
  const closet = useCloset(useLeave())
  return <Closet closet={closet} />
}
