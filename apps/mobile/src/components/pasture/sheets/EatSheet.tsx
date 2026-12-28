import { Pressable, View } from 'react-native'
import { PA } from '@biblemates/pasture'
import { barFill } from '../../../lib/bar-fill'
import { MOON, sheetColors as c } from '../../../theme/pasture/sheets'
import { SoftScroll } from '../../ui/SoftScroll'
import { stageColors as sc } from '../../../theme/pasture/stage'
import { ArtImage } from '../parts/ArtImage'
import { BigButton } from '../parts/BigButton'
import { Sheet } from '../parts/Sheet'
import { useStage } from '../stage'
import { close, farm, run, toDawn, useFarm } from '../store'
import { Art, Heading, T, announce, tell } from './common'

/** Says good night. The night itself comes with the clock: nothing is skipped. */
function rest() {
  const early = farm().st.g < 99
  close('sheet')
  if (early) tell('Not yet. There is still a little to do here.')
  else tell(`Good night. Morning comes in ${toDawn()}, and everything here will keep.`, 5200)
}

/** Energy and food. */
export function EatSheet({ open }: { open: boolean }) {
  const { u } = useStage()
  const f = useFarm()
  const { en } = f.st,
    max = f.maxEnergy(),
    k = en / max,
    full = en >= max
  const foods = f.foods()
  const mood =
    k <= 0.02
      ? 'Worn out'
      : k <= 0.2
        ? 'Nearly worn out'
        : k <= 0.5
          ? 'Getting tired'
          : 'Feeling strong'
  return (
    <Sheet open={open} height={470} label="Energy">
      <Heading
        top={26}
        title={mood}
        sub={
          k <= 0.02
            ? 'Good work today. Eat something, or rest.'
            : 'Work uses energy. Food gives some back.'
        }
      />
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Energy"
        accessibilityValue={{ min: 0, max, now: en }}
        style={{ marginTop: 18 * u, marginHorizontal: 22 * u }}
      >
        <View
          style={{
            height: 18 * u,
            borderRadius: 10 * u,
            overflow: 'hidden',
            backgroundColor: c.energyBack,
          }}
        >
          <View
            testID="eat-fill"
            style={[
              { backgroundColor: k <= 0.2 ? c.energyLow : k <= 0.5 ? c.energyMid : c.energyHigh },
              barFill(k, 18 * u),
            ]}
          />
        </View>
        <T s={10.5} w={700} color={c.note} style={{ textAlign: 'center', marginTop: 4 * u }}>
          {`${en} of ${max}`}
        </T>
      </View>
      <SoftScroll
        color={sc.sheet}
        style={{ marginTop: 9 * u, marginBottom: 88 * u }}
        contentContainerStyle={{ paddingHorizontal: 14 * u, gap: 7 * u }}
        showsVerticalScrollIndicator={false}
      >
        {foods.map((food) => (
          <View
            key={food.k}
            style={{
              height: 50 * u,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10 * u,
              paddingLeft: 10 * u,
              paddingRight: 8 * u,
              borderRadius: 14 * u,
              backgroundColor: c.row,
            }}
          >
            <Art svg={food.k === 'bread' ? PA.bread(34) : PA.produce(food.k, 34)} h={34} />
            <View style={{ flex: 1 }}>
              <T s={12.5} w={700}>{`${food.name} × ${food.n}`}</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 * u }}>
                <Art svg={PA.bolt(8)} h={10} />
                <T s={10} color={c.body}>
                  {`+${food.energy}${food.sells ? ` · or sells for ${food.sells}` : ''}`}
                </T>
              </View>
            </View>
            <Pressable
              onPress={() => {
                run((farm) => farm.eat(food.k))
                announce(`${farm().st.en} of ${max} energy`)
              }}
              disabled={full}
              accessibilityRole="button"
              accessibilityLabel={`Eat ${food.name}, gives ${food.energy} energy`}
              accessibilityState={{ disabled: full }}
              hitSlop={6 * u}
              style={({ pressed }) => ({
                height: 34 * u,
                paddingHorizontal: 15 * u,
                justifyContent: 'center',
                borderRadius: 11 * u,
                backgroundColor: full ? c.eatOff : c.eat,
                boxShadow: `0 ${(pressed ? 1 : 3) * u}px 0 ${full ? c.eatOffEdge : c.eatEdge}`,
                transform: [{ translateY: pressed ? 2 * u : 0 }],
              })}
            >
              <T s={12} w={700} color={c.white}>
                Eat
              </T>
            </Pressable>
          </View>
        ))}
        {!foods.length && (
          <T
            s={10.5}
            color={c.body}
            style={{ textAlign: 'center', lineHeight: 14 * u, paddingTop: 44 * u }}
          >
            {
              'Nothing to eat in your bag.\nFruit and most vegetables work, and Hattie bakes bread in town.'
            }
          </T>
        )}
      </SoftScroll>
      <BigButton
        alt
        label="Rest until morning"
        icon={<ArtImage svg={MOON} />}
        onPress={rest}
        style={{ position: 'absolute', left: 14 * u, right: 14 * u, bottom: 30 * u }}
      />
    </Sheet>
  )
}
