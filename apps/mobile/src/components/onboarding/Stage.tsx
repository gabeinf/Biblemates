import { useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { oc } from '../../theme/onboarding'

/**
 * An onboarding screen drawn on the lab's 299-wide frame. Children are `Box`es in reference px, measured from just below
 * the status bar; `bottom` styles anchor a button to the screen's foot. It scrolls only when the screen is shorter than
 * `min` reference px. `header` says the layout already drew a header (and the safe area), so no insets are added here.
 */
export function Stage({
  children,
  bg,
  header = false,
  min = 647,
}: {
  children: ReactNode
  /** Full-bleed art behind everything (a `Meadow`). */
  bg?: ReactNode
  header?: boolean
  min?: number
}) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const [h, setH] = useState(0)
  const top = header ? 0 : insets.top
  const bottom = header ? 0 : insets.bottom
  return (
    <View
      testID="onboarding-stage"
      style={styles.root}
      onLayout={(e) => setH(e.nativeEvent.layout.height)}
    >
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ height: Math.max(h, min * u + top + bottom) }}
      >
        {bg}
        <View style={[styles.body, { top, bottom }]}>{children}</View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: oc.paper },
  body: { position: 'absolute', left: 0, right: 0 },
})
