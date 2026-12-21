import { useRouter } from 'expo-router'
import { SheepCreator } from '../../components/SheepCreator'
import { setMyLook, useMyLook } from '../../hooks/use-my-look'

/** Edit your sheep. The pick is saved on this device at once and synced to the profile by useLookSync. */
export default function SheepCreatorScreen() {
  const router = useRouter()
  const look = useMyLook()
  return (
    <SheepCreator
      initial={look}
      onClose={() => router.back()}
      onDone={(next) => {
        setMyLook(next)
        router.back()
      }}
    />
  )
}
