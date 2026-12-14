import { useState } from 'react'
import { RefreshControl, ScrollView } from 'react-native'
import { TabError, TabErrorBoundary } from '../../../components/TabError'
import { AppText, PastureView } from '../../../components/ui'
import { useCircle, useMembers, useMyCircle } from '../../../hooks/queries'
import { space, useTheme } from '../../../theme'

export { TabErrorBoundary as ErrorBoundary }

export default function Pasture() {
  const theme = useTheme()
  const circle = useCircle()
  const members = useMembers(circle.id)
  const myCircle = useMyCircle()
  const [refreshing, setRefreshing] = useState(false)

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await Promise.all([myCircle.refetch(), members.refetch()])
    } finally {
      setRefreshing(false)
    }
  }

  if (members.isError && !members.data) return <TabError onRetry={onRefresh} />

  return (
    <ScrollView
      testID="pasture-scroll"
      style={{ backgroundColor: theme.bg }}
      contentContainerStyle={{ gap: space.md }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <AppText variant="title" style={{ paddingHorizontal: space.lg }}>
        {circle.name}
      </AppText>
      <PastureView lambCount={members.data?.length ?? 0} />
    </ScrollView>
  )
}
