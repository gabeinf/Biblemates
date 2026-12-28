/** The arrow that hides and shows the tabs. A held tool hides them; the arrow puts it away. */
import { Pressable, View } from 'react-native'
import { type Farm } from '@biblemates/pasture'
import { hudColors as c, hudIcons } from '../../../theme/pasture/hud'
import { ArtImage } from '../parts/ArtImage'
import { useQuestBadge } from '../../../hooks/use-quest-state'
import { useStage } from '../stage'
import { run, useUi } from '../store'

export function TabArrow({ farm: f }: { farm: Farm }) {
  const { u, bar } = useStage()
  const phase = useUi((s) => s.phase)
  const farmPlace = useUi((s) => s.place) === 'farm'
  const held = farmPlace && f.st.tool !== 'hand'
  const dot = useQuestBadge() > 0 // what the hidden bar shows on Quests
  const away = !f.st.nav || held
  const night = phase === 'eve' || phase === 'late'
  const press = () =>
    run((g) => {
      if (held) {
        g.st.tool = 'hand'
        g.st.nav = 1
      } else g.st.nav = g.st.nav ? 0 : 1
    })
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={away ? 'Show tabs' : 'Hide tabs'}
      accessibilityState={{ expanded: !away }}
      onPress={press}
      hitSlop={10 * u}
      style={{
        position: 'absolute',
        alignSelf: 'center',
        bottom: (away ? 23 : bar) * u,
        width: 60 * u,
        height: (away ? 24 : 20) * u,
        borderTopLeftRadius: 12 * u,
        borderTopRightRadius: 12 * u,
        borderBottomLeftRadius: away ? 12 * u : 0,
        borderBottomRightRadius: away ? 12 * u : 0,
        backgroundColor: away
          ? c.navAway
          : phase === 'eve'
            ? c.navEve
            : phase === 'late'
              ? c.navLate
              : c.navDay,
        boxShadow: away ? `0 ${2 * u}px 0 ${c.creamEdge}` : undefined,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ArtImage svg={hudIcons.chevron(night && !away ? c.navNightIcon : c.navDayIcon, away)} />
      {away && dot && (
        <View
          testID="tab-dot"
          style={{
            position: 'absolute',
            right: 9 * u,
            top: 3 * u,
            width: 8 * u,
            height: 8 * u,
            borderRadius: 4 * u,
            backgroundColor: c.badge,
          }}
        />
      )}
    </Pressable>
  )
}
