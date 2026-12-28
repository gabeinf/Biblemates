/** Tabitha: your own sheep tries things on, before and after they are yours. */
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PA } from '@biblemates/pasture'
import { clothesName, type WearKind } from '../../../lib/closet'
import { getMyLook, setMyLook, useMyLook } from '../../../lib/look-store'
import { shopColors as c, shopIcons, shopLook } from '../../../theme/pasture/shops'
import { clothesSvg, ClothesArt } from '../../ClothesArt'
import { LambView } from '../../ui/LambView'
import { SoftScroll } from '../../ui/SoftScroll'
import { Label } from '../hud/shared'
import { ArtImage } from '../parts/ArtImage'
import { useStage } from '../stage'
import { useFarm } from '../store'
import { at, Card, deal, Grid, Price, Tabs, useShop, type Point } from './kit'
import { any, SEWN } from './lines'

const TABS: { kind: WearKind; name: string; some: string }[] = [
  { kind: 'hat', name: 'Hats', some: 'A hat' },
  { kind: 'glasses', name: 'Glasses', some: 'Glasses' },
  { kind: 'neck', name: 'Neck', some: 'Something for the neck' },
  { kind: 'wool', name: 'Wool', some: 'A color' },
]
type Picked = { kind: WearKind; id: string }
const BEAM_MS = 1500
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** What is on one shelf, in the order it opens and costs. */
const shelf = (kind: WearKind) =>
  Object.entries(PA.E.wear as Record<string, [number, number]>)
    .filter(([k]) => k.startsWith(`${kind}:`))
    .sort(([, a], [, b]) => a[1] - b[1] || a[0] - b[0])
    .map(([k]) => k.split(':')[1])

export function Tailor() {
  const f = useFarm()
  const shop = useShop()
  const { u } = useStage()
  const { bottom } = useSafeAreaInsets()
  const mine = useMyLook()
  const [tab, setTab] = useState(0)
  const [on, setOn] = useState<Picked | null>(null)
  const [glad, setGlad] = useState(0)
  useEffect(() => {
    if (!glad) return
    const t = setTimeout(() => setGlad(0), BEAM_MS)
    return () => clearTimeout(t)
  }, [glad])
  const { kind, some } = TABS[tab]

  const buy = (id: string, from?: Point) => {
    const k = `${kind}:${id}`,
      price = f.wear(k)?.price
    if (f.wear(k)?.owned) return setOn({ kind, id }) // also the second tap of a double tap
    const res = deal((farm) => farm.buyWear(k))
    if (!res.ok) return shop.talk(res.say!)
    setOn({ kind, id })
    setGlad((n) => n + 1)
    if (price) shop.fly(PA.coin(17), 17, 'chip', from, 5)
    if (kind !== 'wool') shop.fly(clothesSvg(kind, id, 34, 28), 34, from, undefined, 1, 160)
    shop.talk(any(SEWN), true)
  }
  const wear = ({ kind, id }: Picked) => {
    setMyLook({ ...getMyLook(), [kind]: id })
    setGlad((n) => n + 1)
    shop.talk('Look at you! Sorry. I am staring.', true)
  }

  return (
    <>
      <Mirror
        on={on}
        owned={!!on && !!f.wear(`${on.kind}:${on.id}`)?.owned}
        happy={!!glad}
        wear={wear}
        keep={() => {
          setOn(null)
          shop.talk('Folded, and off to your closet.')
        }}
      />
      <View style={{ paddingHorizontal: 12 * u }}>
        <Tabs tabs={TABS} on={tab} pick={setTab} />
      </View>
      <SoftScroll
        key={tab} // each shelf starts at its top
        color={shopLook('tailor', false).p}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 12 * u, paddingBottom: 40 * u + bottom }}
      >
        <Grid>
          {shelf(kind).map((id) => {
            const w = f.wear(`${kind}:${id}`)
            if (!w) return null // the shop is gone: another server
            const name = cap(clothesName(kind, id)),
              cost = w.price.toLocaleString('en-US')
            const worn = mine[kind] === id
            return (
              <Card
                key={id}
                bare
                bg={c.clothesBg}
                height={148}
                onPress={
                  w.ch ? () => buy(id) : () => setOn({ kind, id }) // still on her table: she says so
                }
                label={
                  w.ch
                    ? `${some}. Opens in chapter ${w.ch}`
                    : `Try on: ${name}${worn ? ', worn now' : ''}`
                }
                art={
                  <View style={{ height: 60 * u, justifyContent: 'center' }}>
                    <ClothesArt
                      kind={kind}
                      id={id}
                      width={72 * u}
                      height={(kind === 'wool' ? 48 : 58) * u}
                      shape={w.ch ? c.shape : undefined}
                    />
                  </View>
                }
                button={
                  <Price
                    label={
                      w.owned
                        ? `${name}, yours`
                        : w.ch
                          ? `${some}, ${cost} coins, opens in chapter ${w.ch}`
                          : w.price
                            ? `Buy ${name}, ${cost} coins`
                            : `Take ${name}, on the house`
                    }
                    text={w.owned ? 'Yours' : w.price ? cost : 'Free'}
                    coin={!w.owned && !!w.price}
                    icon={w.ch ? <ArtImage svg={shopIcons.lock} /> : undefined}
                    off={w.owned || !!w.ch || f.st.coins < w.price}
                    onPress={(e) => buy(id, at(e))}
                  />
                }
              >
                <Label size={w.ch ? 10 : 12} color={w.ch ? c.sub : c.text} lines={1}>
                  {w.ch ? `Opens in chapter ${w.ch}` : name}
                </Label>
              </Card>
            )
          })}
        </Grid>
      </SoftScroll>
    </>
  )
}

/** Your sheep with `on` over what it wears, and what to do with it once it is yours. */
function Mirror({
  on,
  owned,
  happy,
  wear,
  keep,
}: {
  on: Picked | null
  owned: boolean
  happy: boolean
  wear: (p: Picked) => void
  keep: () => void
}) {
  const { u, short } = useStage()
  const mine = useMyLook()
  const size = (short ? 84 : 104) * u
  const worn = !!on && mine[on.kind] === on.id
  const name = on && cap(clothesName(on.kind, on.id))
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12 * u,
        marginHorizontal: 12 * u,
        marginBottom: 8 * u,
        marginTop: 2 * u,
        // room for both buttons, so nothing moves when they come
        minHeight: 110 * u,
      }}
    >
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={name ? `${mine.name}, wearing: ${name}` : mine.name}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 4 * u,
          borderColor: c.mirrorEdge,
          backgroundColor: c.mirror,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View pointerEvents="none">
          <LambView
            view="front"
            size={Math.round(size * 0.94)}
            look={on ? { ...mine, [on.kind]: on.id } : mine}
            mood={happy ? 'happy' : 'idle'}
          />
        </View>
      </View>
      <View style={{ flex: 1, gap: 7 * u }}>
        <View accessible accessibilityLiveRegion="polite">
          <Label size={14} weight={800} color={c.text} lines={1}>
            {name ?? mine.name}
          </Label>
          <Label size={10} weight={600} line={13} color={c.sub}>
            {!on
              ? 'Tap something to try it on.'
              : worn
                ? 'You are wearing it.'
                : owned
                  ? 'It is yours.'
                  : 'Only trying it on.'}
          </Label>
        </View>
        {on && owned && !worn ? (
          <>
            <Price
              style={{ height: 32 * u }}
              label="Wear it now"
              text="Wear it now"
              onPress={() => wear(on)}
            />
            <Price
              second
              label="Keep it in the closet"
              text="Keep it in the closet"
              onPress={keep}
            />
          </>
        ) : null}
      </View>
    </View>
  )
}
