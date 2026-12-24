import { Pressable, ScrollView, View } from 'react-native'
import { PA, total, worth } from '@biblemates/pasture'
import { sheetColors as c } from '../../../theme/pasture/sheets'
import { BigButton } from '../parts/BigButton'
import { Coin } from '../parts/Coin'
import { Sheet } from '../parts/Sheet'
import { useStage } from '../stage'
import { close, run, toDawn, useFarm } from '../store'
import { announce, Art, Heading, T } from './common'

/** The market box: what goes in tonight is sold at dawn. */
export function BoxSheet({ open }: { open: boolean }) {
  const { u } = useStage()
  const { bag, box } = useFarm().st
  const rows: string[] = PA.goods().filter((k: string) => bag[k] || box[k])
  const inHand = total(bag),
    haul = worth(box),
    tonight = !inHand && haul > 0
  const move = (k: string, n: number) => {
    run((f) => f.boxMove(k, n))
    announce(`${box[k] || 0} ${PA.C[k].name} in the box`)
  }
  return (
    <Sheet open={open} height={470} label="The market box">
      <View style={{ alignItems: 'center', marginTop: 22 * u }}>
        <Art svg={PA.box()} h={66} />
      </View>
      <Heading
        top={6}
        title="The market box"
        sub={`Barnaby hauls it to town overnight.\nCoins are waiting at dawn, in ${toDawn()}.`}
      />
      <ScrollView
        style={{ marginTop: 10 * u, marginBottom: 88 * u }}
        contentContainerStyle={{ paddingHorizontal: 12 * u, paddingBottom: 3 * u, gap: 7 * u }}
        showsVerticalScrollIndicator={false}
      >
        {rows.map((k) => (
          <View
            key={k}
            style={{
              height: 52 * u,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10 * u,
              paddingHorizontal: 11 * u,
              borderRadius: 14 * u,
              backgroundColor: c.row,
              boxShadow: `0 ${2 * u}px 0 ${c.rowEdge}`,
            }}
          >
            <Art svg={PA.produce(k, 32)} h={32} />
            <View
              accessible
              accessibilityLabel={`${PA.C[k].name}, ${PA.C[k].sell} coins each, ${bag[k] || 0} in hand, ${box[k] || 0} in the box`}
              style={{ flex: 1 }}
            >
              <T s={12} w={700}>
                {PA.C[k].name}
              </T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 * u }}>
                <Coin size={10} />
                <T s={9} color={c.body}>{`${PA.C[k].sell} each · ${bag[k] || 0} in hand`}</T>
              </View>
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                height: 32 * u,
                borderRadius: 10 * u,
                backgroundColor: c.step,
              }}
            >
              <Step
                sign="−"
                label={`Take out ${PA.C[k].name}`}
                off={!box[k]}
                onPress={() => move(k, -1)}
              />
              <T s={12.5} w={800} style={{ minWidth: 30 * u, textAlign: 'center' }}>
                {box[k] || 0}
              </T>
              <Step
                sign="+"
                label={`Put in ${PA.C[k].name}`}
                off={!bag[k]}
                onPress={() => move(k, 1)}
              />
            </View>
          </View>
        ))}
        {!rows.length && (
          <View style={{ padding: 14 * u, borderRadius: 14 * u, backgroundColor: c.row }}>
            <T s={10.5} color={c.body} style={{ textAlign: 'center', lineHeight: 14 * u }}>
              Nothing to sell yet. Pick something ripe and it will show up here.
            </T>
          </View>
        )}
      </ScrollView>
      <BigButton
        label={tonight ? `Tonight’s haul ${haul}` : 'Put everything in'}
        spoken={tonight ? `Tonight’s haul, ${haul} coins` : undefined}
        icon={tonight ? <Coin size={18} /> : undefined}
        disabled={!rows.length}
        onPress={() => (inHand ? run((f) => f.boxAll()) : close('sheet'))}
        style={{ position: 'absolute', left: 14 * u, right: 14 * u, bottom: 30 * u }}
      />
    </Sheet>
  )
}

function Step({
  sign,
  label,
  off,
  onPress,
}: {
  sign: string
  label: string
  off: boolean
  onPress: () => void
}) {
  const { u } = useStage()
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      hitSlop={{ top: 6 * u, bottom: 6 * u }}
      style={({ pressed }) => ({
        width: 30 * u,
        height: 32 * u,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: off ? 0.3 : pressed ? 0.5 : 1,
      })}
    >
      <T s={17} w={700} color={c.stepInk}>
        {sign}
      </T>
    </Pressable>
  )
}
