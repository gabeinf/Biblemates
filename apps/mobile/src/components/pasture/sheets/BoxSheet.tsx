import { useCallback, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { PA, total, worth } from '@biblemates/pasture'
import { sheetColors as c } from '../../../theme/pasture/sheets'
import { SoftScroll } from '../../ui/SoftScroll'
import { stageColors as sc } from '../../../theme/pasture/stage'
import { BigButton } from '../parts/BigButton'
import { Coin } from '../parts/Coin'
import { Sheet } from '../parts/Sheet'
import { Flights, type Flight } from '../shops/Flights'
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
  const reduce = useReducedMotion()
  const [flying, setFlying] = useState<Flight[]>([])
  const next = useRef(0)
  // what was in the air when the sheet closed does not fly again
  if (!open && flying.length) setFlying([])
  const list = useRef({ top: 160, scroll: 0 })
  const land = useCallback((id: number) => setFlying((all) => all.filter((x) => x.id !== id)), [])
  /** Crops hop into the box: from a point of the sheet, in design px. */
  const fly = (crops: { k: string; x: number; y: number }[]) => {
    if (reduce) return
    const added = crops.map(({ k, x, y }, i) => ({
      id: next.current++,
      svg: PA.produce(k, 28),
      size: 28,
      delay: i * 70,
      from: { x: x * u, y: y * u },
      to: { x: 149.5 * u, y: 55 * u },
    }))
    setFlying((all) => [...all, ...added])
  }
  const move = (k: string, n: number) => {
    run((f) => f.boxMove(k, n))
    announce(`${box[k] || 0} ${PA.C[k].name} in the box`)
    // the + button of this row
    const y = list.current.top + rows.indexOf(k) * 59 + 26 - list.current.scroll
    if (n > 0) fly([{ k, x: 261, y }])
  }
  const putAll = () => {
    const crops = Object.entries(bag).flatMap(([k, n]) =>
      Array.from({ length: Math.min(4, n) }, (_, j) => ({ k, x: 60 + j * 44, y: 123 })),
    )
    run((f) => f.boxAll())
    fly(crops)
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
      <SoftScroll
        color={sc.sheet}
        style={{ marginTop: 10 * u, marginBottom: 88 * u }}
        contentContainerStyle={{ paddingHorizontal: 12 * u, paddingBottom: 3 * u, gap: 7 * u }}
        showsVerticalScrollIndicator={false}
        onLayout={(e) => void (list.current.top = e.nativeEvent.layout.y)}
        onScroll={(e) => void (list.current.scroll = e.nativeEvent.contentOffset.y)}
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
      </SoftScroll>
      <BigButton
        label={tonight ? `Tonight’s haul ${haul}` : 'Put everything in'}
        spoken={tonight ? `Tonight’s haul, ${haul} coins` : undefined}
        icon={tonight ? <Coin size={18} /> : undefined}
        disabled={!rows.length}
        onPress={() => (inHand ? putAll() : close('sheet'))}
        style={{ position: 'absolute', left: 14 * u, right: 14 * u, bottom: 30 * u }}
      />
      <Flights items={flying} land={land} />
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
