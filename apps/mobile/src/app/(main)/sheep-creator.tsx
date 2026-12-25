import { useRouter } from 'expo-router'
import { Closet, useCloset } from '../../components/Closet'

/** The closet by itself: from Profile, and from Today when there is no going into the house. Synced by useLookSync. */
export default function ClosetScreen() {
  const router = useRouter()
  const closet = useCloset(() => (router.canGoBack() ? router.back() : router.replace('/today')))
  return <Closet closet={closet} />
}
