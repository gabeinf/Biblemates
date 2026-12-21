import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { LESSON_REF } from '../../lib/onboarding-lesson'
import { oc } from '../../theme/onboarding'
import { Txt } from '../quests/parts'
import { Plate } from '../session/parts'

/** The small gold "JOHN 3:16" label. */
export function RefPill() {
  const u = useDesignScale()
  return (
    <View
      accessibilityLabel="John 3:16"
      style={{
        alignSelf: 'flex-start',
        backgroundColor: oc.refBg,
        borderRadius: 99,
        paddingVertical: 3 * u,
        paddingHorizontal: 10 * u,
      }}
    >
      <Txt size={10} weight={700} color={oc.refInk} style={{ letterSpacing: 0.8 * u }}>
        {LESSON_REF}
      </Txt>
    </View>
  )
}

/** The white card the lesson's verse sits on. It is at least `minH` reference px tall and grows with its content. */
export function VerseCard({ minH = 0, children }: { minH?: number; children: ReactNode }) {
  const u = useDesignScale()
  return (
    <Plate radius={18} lift={2} style={{ alignSelf: 'stretch' }}>
      <View
        style={{ minHeight: minH * u, padding: 16 * u, paddingHorizontal: 18 * u, gap: 12 * u }}
      >
        {children}
      </View>
    </Plate>
  )
}
