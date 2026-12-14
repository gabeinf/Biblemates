import { View } from 'react-native'
import { EmptyState } from './ui'
import { useTheme } from '../theme'

/** Kind retry state for a tab whose data failed to load. */
export function TabError({ onRetry }: { onRetry: () => void }) {
  const theme = useTheme()
  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: theme.bg }}>
      <EmptyState
        mood="sad"
        headline="Something went wrong"
        body="We couldn't load this just now. Check your connection and try again."
        cta={{ label: 'Try again', onPress: onRetry }}
      />
    </View>
  )
}

/** Route-level `ErrorBoundary` export for the main tabs: `export { TabErrorBoundary as ErrorBoundary }`. */
export function TabErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  return <TabError onRetry={() => void retry()} />
}
