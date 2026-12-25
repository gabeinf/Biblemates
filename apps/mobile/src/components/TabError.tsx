import { View } from 'react-native'
import { EmptyState, Loading } from './ui'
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

/** What a pushed screen shows until its data is here. A request ends in 10 s at the latest (lib/time-limit.ts), so this does too. */
export function Waiting({ q }: { q: { isError: boolean; refetch: () => unknown } }) {
  return q.isError ? <TabError onRetry={() => void q.refetch()} /> : <Loading />
}

/** Route-level `ErrorBoundary` export for the main tabs: `export { TabErrorBoundary as ErrorBoundary }`. */
export function TabErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  return <TabError onRetry={() => void retry()} />
}
