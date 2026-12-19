import { Pressable, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { WEATHER } from '../../lib/today-goals'
import { tc } from '../../theme/today'
import { Txt } from '../quests/parts'
import { WeatherIcon } from './icons'

/** "How’s your heart?" strip (reference left 12, top 346, 275 x 34): five weather buttons, one selected. */
export function HeartStrip({ weather, onPick }: { weather: number | null; onPick: (k: number) => void }) {
  const u = useDesignScale()
  return (
    <View
      testID="heart-strip"
      style={{
        width: 275 * u,
        height: 34 * u,
        borderRadius: 12 * u,
        backgroundColor: tc.strip,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: 12 * u,
        paddingRight: 5 * u,
      }}
    >
      <Txt size={11} weight={600} color={tc.white} numberOfLines={1} fit style={{ flexShrink: 1 }}>
        How’s your heart?
      </Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel="How’s your heart?" style={{ flexDirection: 'row', gap: 4 * u }}>
        {WEATHER.map((w, k) => {
          const on = weather === k
          return (
            <Pressable
              key={w.name}
              onPress={() => onPick(k)}
              hitSlop={{ top: 8 * u, bottom: 8 * u, left: 2 * u, right: 2 * u }}
              accessibilityRole="radio"
              accessibilityLabel={w.name}
              accessibilityState={{ selected: on, checked: on }}
              aria-checked={on}
              testID={`weather-${k}`}
              style={({ pressed }) => ({
                width: 26 * u,
                height: 26 * u,
                borderRadius: 13 * u,
                backgroundColor: on ? tc.white : tc.weatherBtn,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pressed ? 0.9 : 1 }],
              })}
            >
              {on && (
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: -2 * u,
                    top: -2 * u,
                    width: 30 * u,
                    height: 30 * u,
                    borderRadius: 15 * u,
                    borderWidth: 2 * u,
                    borderColor: tc.weatherRing,
                  }}
                />
              )}
              <WeatherIcon k={k} size={19 * u} />
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
