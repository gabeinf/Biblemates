import { useEffect } from 'react'
import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { dayLine, firstLines, rolls, type SharedStreak } from '../../lib/shared-streak'
import { st } from '../../theme/streak'
import { haptic } from '../ui/haptics'
import { LambView } from '../ui/LambView'
import { Txt } from '../quests/parts'
import { BigNumber, BigSlab, Flames, Page, Sunburst, WeekRow } from './parts'

/** My first study of the day (`first`), or a day that was completed while I was away: the flames, the number and the week. */
export function DayIn({
  s,
  first,
  onDone,
}: {
  s: SharedStreak
  first: boolean
  onDone: () => void
}) {
  const u = useDesignScale()
  const up = first ? rolls(s) : true
  const [title, sub] = first ? firstLines(s) : [dayLine(s)]
  useEffect(() => haptic.success(), [])
  return (
    <Page
      bg={st.coral}
      footer={<BigSlab label="Continue" onPress={onDone} color={st.coralInk} edge={st.coralEdge} />}
    >
      {(sheep) => (
        <>
          <View style={{ alignItems: 'center', justifyContent: 'center', height: sheep * u }}>
            <Sunburst />
            <LambView
              view="front"
              look="default"
              size={sheep * u}
              mood={up ? 'celebrate' : 'happy'}
            />
          </View>
          <View style={{ alignItems: 'center', paddingHorizontal: 20 * u, gap: 2 * u }}>
            <BigNumber n={s.n} from={up ? Math.max(0, s.n - 1) : s.n} />
            <Txt
              testID="moment-title"
              size={18}
              weight={700}
              lineHeight={23}
              color={st.white}
              accessibilityRole="header"
              style={{ textAlign: 'center' }}
            >
              {title}
            </Txt>
          </View>
          <Flames s={s} />
          <WeekRow s={s} />
          {/* its room stays, so the page is the same with and without it */}
          <Txt
            testID="moment-sub"
            size={12}
            weight={600}
            lineHeight={16}
            color={st.white}
            style={{ textAlign: 'center', paddingHorizontal: 30 * u }}
          >
            {sub ?? ' '}
          </Txt>
        </>
      )}
    </Page>
  )
}
