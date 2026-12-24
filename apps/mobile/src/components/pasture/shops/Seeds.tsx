/** Barnaby: seeds by season, with a look ahead. */
import { useState } from 'react'
import { View } from 'react-native'
import { PA, type Farm } from '@biblemates/pasture'
import { shopColors as c, shopIcons } from '../../../theme/pasture/shops'
import { Label } from '../hud/shared'
import { ArtImage } from '../parts/ArtImage'
import { useStage } from '../stage'
import { useFarm } from '../store'
import { at, Card, coins, deal, Grid, Held, Price, Tabs, useShop, type Point } from './kit'
import { any, BUY, LOCKED, POOR } from './lines'

type Shop = ReturnType<typeof useShop>
type Crop = (typeof PA.C)[string]
const season = (i: number): string => PA.SEASONS[i].name
export const lower = (i: number) => season(i).toLowerCase()

/** Buys `n` seeds from where `from` was pressed. False, with Barnaby's reason, when it cannot. */
export function buySeeds(shop: Shop, f: Farm, k: string, n: number, from?: Point) {
  const crop = PA.C[k]
  const no = !f.unlocked(k)
    ? LOCKED
    : !f.inSeason(k)
      ? `Not until ${lower(crop.s[0])}. I will save you some.`
      : coins() < crop.price * n
        ? POOR
        : null
  if (no) {
    shop.talk(no)
    return false
  }
  deal((farm) => farm.buySeed(k, n))
  shop.fly(PA.coin(17), 17, 'chip', from, Math.min(5, n + 1))
  shop.fly(PA.packet(k, 30), 30, from, undefined, 1, 180)
  shop.talk(any(BUY), true)
  return true
}

export function Seeds({ open }: { open: (k: string) => void }) {
  const f = useFarm()
  const shop = useShop()
  const { u } = useStage()
  const [tab, setTab] = useState<number | null>(null)
  const now = f.sea()
  const sea = tab ?? now
  const left = PA.LEN - f.dayOfSeason()
  const list = (PA.seasonal(sea) as string[])
    .slice()
    .sort((a, b) => (PA.C[a].ch ?? 1) - (PA.C[b].ch ?? 1) || PA.C[a].price - PA.C[b].price)
  return (
    <>
      <Tabs
        tabs={[0, 1, 2, 3].map((i) => ({
          name: season(i),
          icon: <ArtImage svg={PA.sIc(i, 14)} size={14} />,
        }))}
        on={sea}
        pick={setTab}
      />
      <Label
        size={10}
        weight={600}
        line={14}
        color={c.note}
        style={{ textAlign: 'center', marginBottom: 8 * u }}
      >
        {sea === now
          ? `${left ? `${left} more day${left > 1 ? 's' : ''} of ${lower(now)}` : `Last day of ${lower(now)}`}. Unfinished crops return as seed, so nothing is lost.`
          : `A look ahead. These go on sale in ${lower(sea)}.`}
      </Label>
      <Grid>
        {list.map((k) => (
          <Seed
            key={k}
            k={k}
            crop={PA.C[k]}
            f={f}
            ahead={sea !== now ? sea : null}
            open={() => (f.unlocked(k) ? open(k) : shop.talk(LOCKED))}
            buy={(from) => buySeeds(shop, f, k, 1, from)}
          />
        ))}
      </Grid>
    </>
  )
}

function Seed({
  k,
  crop,
  f,
  ahead,
  open,
  buy,
}: {
  k: string
  crop: Crop
  f: Farm
  ahead: number | null
  open: () => void
  buy: (from?: Point) => void
}) {
  const { u } = useStage()
  const shop = useShop()
  const unlocked = f.unlocked(k)
  const late =
    ahead === null && unlocked && !crop.tree && !crop.s.includes(f.sea(f.st.day + crop.n))
  const held = f.st.seeds[k]
  const nights = `${crop.n} night${crop.n > 1 ? 's' : ''}${crop.re ? ` · ${crop.picks ? `${crop.picks} picks` : 'keeps giving'}` : ''}`
  const [text, label] = !unlocked
    ? [`Chapter ${crop.ch}`, `${crop.name} opens in chapter ${crop.ch}`]
    : ahead !== null
      ? [`In ${lower(ahead)}`, `${crop.name}, on sale in ${lower(ahead)}`]
      : [`${crop.price}`, `Buy ${crop.name}, ${crop.price} coins`]
  return (
    <Card
      bg={(crop as Crop & { bg: string }).bg}
      faded={!unlocked}
      onPress={open}
      label={[
        crop.name,
        unlocked ? '' : `opens in chapter ${crop.ch}`,
        nights,
        held ? `${held} held` : '',
        late ? 'Too late to ripen' : '',
      ]
        .filter(Boolean)
        .join(', ')}
      art={<ArtImage svg={PA.plantSvg(k, 3, 60)} size={60} />}
      button={
        <Price
          label={label}
          text={text}
          coin={unlocked && ahead === null}
          icon={unlocked ? undefined : <ArtImage svg={shopIcons.lock} />}
          off={!unlocked || ahead !== null || f.st.coins < crop.price}
          onPress={(e) =>
            ahead !== null && unlocked
              ? shop.talk(`These go on sale in ${lower(ahead)}.`)
              : buy(at(e))
          }
        />
      }
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Label size={12} color={c.text} lines={1}>
          {crop.name}
        </Label>
        <View style={{ flexDirection: 'row', gap: 2 * u }}>
          {crop.s.map((i) => (
            <ArtImage key={i} svg={PA.sIc(i, 12)} size={12} />
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 * u }}>
        <ArtImage svg={shopIcons.moon} />
        <Label size={9} weight={600} color={c.sub} lines={1}>
          {nights}
        </Label>
      </View>
      {held ? <Corner n={held} /> : null}
      {late ? <Late /> : null}
    </Card>
  )
}

// the words sit under the picture, so the corner badges climb back up onto it
function Corner({ n }: { n: number }) {
  const { u } = useStage()
  return (
    <View style={{ position: 'absolute', top: -83 * u, right: 0 }}>
      <View style={{ position: 'absolute', right: 0, top: 0, width: 80 * u, height: 30 * u }}>
        <Held n={n} />
      </View>
    </View>
  )
}
function Late() {
  const { u } = useStage()
  return (
    <View
      style={{
        position: 'absolute',
        top: -76 * u,
        left: 2 * u,
        borderRadius: 7 * u,
        paddingHorizontal: 6 * u,
        backgroundColor: c.late,
      }}
    >
      <Label size={8.5} line={14} color={c.white}>
        Too late to ripen
      </Label>
    </View>
  )
}
