import { useEffect, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GuidedShell } from '../../components/guided/GuidedShell'
import { TabError } from '../../components/TabError'
import { ErrorState, Loading } from '../../components/ui'
import { useCircle, useCircleStudy, useMembers } from '../../hooks/queries'
import { useLeave } from '../../hooks/use-leave'
import { setTabBarHidden } from '../../lib/tab-bar'
import { currentDay } from '../../lib/study-day'
import { space, useTheme } from '../../theme'

/** Before the session is there (or when it cannot be): no tab bar and no swipe here, so it brings its own way out. */
function Outside({ children }: { children: ReactNode }) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const leave = useLeave()
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top }}>
      <Pressable
        onPress={leave}
        accessibilityRole="button"
        accessibilityLabel="Close"
        hitSlop={12}
        style={{ alignSelf: 'flex-start', paddingHorizontal: space.lg, paddingVertical: space.md }}
      >
        <Ionicons name="close" size={26} color={theme.text} />
      </Pressable>
      {children}
    </View>
  )
}

/** The guided Today session. Full-screen: the tab bar is tucked away while it's open. */
export default function Guided() {
  const circle = useCircle()
  const cs = useCircleStudy(circle.id)
  const members = useMembers(circle.id)

  useEffect(() => {
    setTabBarHidden(true)
    return () => setTabBarHidden(false)
  }, [])

  if ((cs.isError && !cs.data) || (members.isError && !members.data))
    return (
      <Outside>
        <TabError
          onRetry={() =>
            void Promise.all([cs.isError && cs.refetch(), members.isError && members.refetch()])
          }
        />
      </Outside>
    )
  if (cs.isPending || members.isPending)
    return (
      <Outside>
        <Loading />
      </Outside>
    )
  const day = cs.data ? currentDay(cs.data) : undefined
  if (!cs.data || !day)
    return (
      <Outside>
        <ErrorState message="No study today." onRetry={() => cs.refetch()} />
      </Outside>
    )
  return <GuidedShell day={day} circleStudy={cs.data} members={members.data ?? []} />
}
