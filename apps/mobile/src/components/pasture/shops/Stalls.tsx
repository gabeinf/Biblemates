/** Tubal's tools, Hattie's orders and bread, Lydia's pieces, and our story. */
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { MAX_FREEZES, PA } from '@biblemates/pasture'
import { barFill } from '../../../lib/bar-fill'
import { shopColors as c, shopIcons, toolBg } from '../../../theme/pasture/shops'
import { Label } from '../hud/shared'
import { ArtImage } from '../parts/ArtImage'
import { BigButton } from '../parts/BigButton'
import { useStage } from '../stage'
import { close, useFarm } from '../store'
import { at, Card, deal, Grid, Heading, Held, Note, Price, Row, Tabs, useShop } from './kit'
import { any, CHAPTERS, PLACED } from './lines'

const TOOL_NAMES = ['Copper can', 'Iron can', 'Brass can', 'Brass can']

export function Tools() {
  const f = useFarm()
  const shop = useShop()
  const { u } = useStage()
  const words = {
    can: [
      TOOL_NAMES[f.st.can],
      `Holds ${PA.E.cap[Math.min(3, f.st.can + 1)]} pours, up from ${f.cap()}. The well keeps pace.`,
    ],
    sharp: ['Steel axe & pick', 'Any tree, stump or stone in one swing. Saves a lot of energy.'],
    wide: ['Wide hoe', 'Digs three tiles for the energy of one.'],
    spout: ['Wide spout', 'Waters three tiles for the energy of one. One pour each.'],
  }
  return (
    <Grid>
      {f.tools().map((t) => {
        const k = t.k as keyof typeof words
        const [name, about] = words[k]
        return (
          <Card
            key={k}
            height={172}
            bg={toolBg[k]}
            art={
              <View style={{ marginBottom: 8 * u }}>
                <ArtImage svg={shopIcons.tools[k]} size={50} />
              </View>
            }
            button={
              <Price
                label={t.done ? `${name}, yours` : `Buy ${name}, ${t.price} coins`}
                text={t.done ? 'Yours' : `${t.price}`}
                coin={!t.done}
                off={t.done || f.st.coins < t.price}
                onPress={(e) => {
                  const res = deal((farm) => farm.buyTool(k))
                  if (res.ok) shop.fly(PA.coin(17), 17, 'chip', at(e), 5)
                  if (res.say) shop.talk(res.say, res.ok)
                }}
              />
            }
          >
            <View accessible>
              <Label size={12} color={c.text}>
                {name}
              </Label>
              <Label size={9.5} weight={600} line={12} color={c.sub} lines={4}>
                {about}
              </Label>
            </View>
          </Card>
        )
      })}
    </Grid>
  )
}

export function Bakery() {
  const f = useFarm()
  const shop = useShop()
  const { u } = useStage()
  const baked = f.st.ovens[f.st.day] || 0
  const [full, setFull] = useState(false)
  // an order can earn a chapter: the shop shuts so it can be told
  useEffect(() => {
    if (!full) return
    const t = setTimeout(() => close('sheet'), 1900)
    return () => clearTimeout(t)
  }, [full])
  return (
    <>
      <Heading>TODAY’S ORDERS</Heading>
      {f.orders().map((o) => {
        const name = PA.C[o.k].name
        const have = f.st.bag[o.k] || 0
        return (
          <Row
            key={o.i}
            art={<ArtImage svg={PA.produce(o.k, 40)} size={40} />}
            title={`${o.n} ${name}`}
            sub={o.done ? 'Delivered. Thank you, dear!' : `You have ${have}`}
          >
            <Price
              style={{ height: 32 * u }}
              label={o.done ? `${name} order done` : `Deliver ${o.n} ${name} for ${o.pay} coins`}
              text={o.done ? 'Done' : `${o.pay}`}
              coin={!o.done}
              off={o.done || have < o.n}
              onPress={(e) => {
                if (o.done) return
                const res = deal((farm) => farm.deliver(o.i))
                if (res.ok) {
                  shop.fly(PA.produce(o.k, 28), 28, at(e), undefined, Math.min(4, o.n))
                  shop.fly(PA.coin(18), 18, undefined, 'chip', 6, 350)
                  if (f.chapterReady()) setFull(true)
                }
                if (res.say) shop.talk(res.say, res.ok)
              }}
            />
          </Row>
        )
      })}
      {PA.E.orders(f.st.goals || 0) < 3 ? (
        <Note>Finish a Today goal and Hattie has another order for you.</Note>
      ) : null}
      <Heading>FRESH BREAD</Heading>
      <Row
        art={<ArtImage svg={PA.bread(40)} size={40} />}
        title="Loaf"
        sub={3 - baked ? `Gives 30 energy. ${3 - baked} left today` : 'Sold out until morning'}
      >
        <Price
          style={{ height: 32 * u }}
          label={`Buy a loaf, ${PA.E.bread} coins`}
          text={`${PA.E.bread}`}
          coin
          off={f.st.coins < PA.E.bread || baked >= 3}
          onPress={(e) => {
            const res = deal((farm) => farm.buyBread())
            if (res.ok) shop.fly(PA.bread(28), 28, at(e), undefined)
            if (res.say) shop.talk(res.say, res.ok)
          }}
        />
      </Row>
      <Note>
        Hattie pays half again what the market does, and pays right away. New orders every morning.
      </Note>
    </>
  )
}

/** The last piece bought: what build mode starts with. */
let lastPiece: string | null = null

export function Market({ goBuild }: { goBuild: (k: string | null) => void }) {
  const f = useFarm()
  const shop = useShop()
  const { u } = useStage()
  const [tab, setTab] = useState(0)
  const pieces = (PA.PIECES as string[]).filter((k) => PA.D[k].cat === tab && PA.D[k].price)
  return (
    <>
      <Tabs
        tabs={['Paths', 'Garden', 'Lights', 'Big'].map((name) => ({ name }))}
        on={tab}
        pick={(i) => {
          setTab(i)
          shop.top()
        }}
      />
      <Grid>
        {pieces.map((k) => {
          const d = PA.D[k]
          const name = `${d.name}${d.pack ? ` × ${d.pack}` : ''}`
          const how = d.mk ? `Or build it from ${d.mk.wood ? 'wood' : 'stone'}` : d.tip
          const held = f.st.decor[k]
          return (
            <Card
              key={k}
              bg={c.marketBg}
              art={<ArtImage svg={PA.decor(k, 50)} size={50} />}
              button={
                <Price
                  label={`Buy ${name}, ${d.price} coins`}
                  text={d.price.toLocaleString()}
                  coin
                  off={f.st.coins < d.price}
                  onPress={(e) => {
                    const res = deal((farm) => farm.buyPiece(k))
                    if (!res.ok) return shop.talk(res.say!)
                    lastPiece = k
                    const from = at(e)
                    shop.fly(PA.coin(17), 17, 'chip', from, 2)
                    shop.fly(PA.decor(k, 34), 34, from, undefined, 1, 160)
                    shop.talk(res.say ?? any(PLACED), true)
                  }}
                />
              }
            >
              <View
                accessible
                accessibilityLabel={[name, how, held ? `${held} held` : '']
                  .filter(Boolean)
                  .join(', ')}
              >
                <Label size={12} color={c.text} lines={1}>
                  {name}
                </Label>
                <Label size={9} weight={600} color={c.sub} lines={1}>
                  {how}
                </Label>
              </View>
              {held ? (
                <View
                  style={{
                    position: 'absolute',
                    top: -83 * u,
                    right: 0,
                    width: 80 * u,
                    height: 30 * u,
                  }}
                >
                  <Held n={held} />
                </View>
              ) : null}
            </Card>
          )
        })}
      </Grid>
      {f.st.own.build ? (
        <BigButton
          label="Go home and build"
          style={{ marginTop: 12 * u }}
          onPress={() =>
            goBuild(
              (lastPiece && f.st.decor[lastPiece]
                ? lastPiece
                : (PA.PIECES as string[]).find((k) => f.st.decor[k])) ?? null,
            )
          }
        />
      ) : null}
      {f.freezes === null ? null : <Freeze />}
    </>
  )
}

/** The streak freeze, from the same stall. Hidden while the server does not sell it here. */
function Freeze() {
  const f = useFarm()
  const shop = useShop()
  const { u } = useStage()
  const held = f.freezes ?? 0
  const full = held >= MAX_FREEZES
  return (
    <View style={{ marginTop: 14 * u }}>
      <Heading>FOR YOUR STREAK</Heading>
      <Row
        art={<ArtImage svg={shopIcons.freeze} size={40} />}
        title="Streak freeze"
        sub={`Covers one missed day. You hold ${held} of ${MAX_FREEZES}`}
      >
        <Price
          style={{ height: 32 * u }}
          label={
            full ? 'Streak freeze, you hold the most' : `Buy a streak freeze, ${PA.E.freeze} coins`
          }
          text={full ? 'Full' : `${PA.E.freeze}`}
          coin={!full}
          off={full || f.st.coins < PA.E.freeze}
          onPress={(e) => {
            const res = deal((farm) => farm.buyFreeze())
            if (res.ok) shop.fly(PA.coin(17), 17, 'chip', at(e), 3)
            if (res.say) shop.talk(res.say, res.ok)
          }}
        />
      </Row>
    </View>
  )
}

export function Story() {
  const f = useFarm()
  const { u } = useStage()
  return (
    <>
      {CHAPTERS.map((ch, i) => {
        const n = i + 1
        const now = n === f.st.ch
        const ok = n < f.st.ch
        const sold = Math.min(f.st.earned, ch.goal)
        const counts = now && !!ch.goal
        return (
          <View
            key={ch.t}
            accessible
            accessibilityLabel={[
              `Chapter ${n}${ok ? ', done' : now ? ', now' : ''}`,
              ch.t,
              ch.s,
              counts ? `${ch.g} at market, ${sold} so far` : '',
              ok || !ch.goal ? '' : `Opens: ${ch.r}`,
            ]
              .filter(Boolean)
              .join('. ')}
            style={{
              borderRadius: 15 * u,
              backgroundColor: c.white,
              boxShadow: now
                ? `0 0 0 ${2 * u}px ${c.now}, 0 ${3 * u}px 0 ${2 * u}px ${c.nowEdge}`
                : `0 ${2 * u}px 0 ${c.cardEdge}`,
              paddingVertical: 11 * u,
              paddingRight: 12 * u,
              paddingLeft: 50 * u,
              marginBottom: 8 * u,
              opacity: now || ok ? 1 : 0.62,
            }}
          >
            <View
              style={{
                position: 'absolute',
                left: 11 * u,
                top: 11 * u,
                width: 28 * u,
                height: 28 * u,
                borderRadius: 14 * u,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: ok ? c.done : now ? c.now : c.dot,
              }}
            >
              {ok ? (
                <ArtImage svg={shopIcons.ok(13)} />
              ) : (
                <Label size={13} weight={800} color={now ? c.nowText : c.wood}>
                  {n}
                </Label>
              )}
            </View>
            <Label size={12} color={c.text}>
              {ch.t}
            </Label>
            <Label size={9.5} weight={500} line={13} color={c.soft}>
              {ch.s}
            </Label>
            {counts ? (
              <>
                <View
                  style={{
                    height: 8 * u,
                    borderRadius: 4 * u,
                    overflow: 'hidden',
                    backgroundColor: c.barTrack,
                    marginTop: 7 * u,
                    marginBottom: 4 * u,
                  }}
                >
                  <View
                    testID="story-fill"
                    style={[{ backgroundColor: c.barFill }, barFill(sold / ch.goal, 8 * u)]}
                  />
                </View>
                <Label
                  size={9.5}
                  line={13}
                  color={c.wood}
                >{`${ch.g} at market · ${sold} so far`}</Label>
              </>
            ) : null}
            {ok || !ch.goal ? null : (
              <Label size={9.5} weight={600} line={13} color={c.head}>{`Opens: ${ch.r}`}</Label>
            )}
          </View>
        )
      })}
      <Note quote>
        “While the earth remaineth, seedtime and harvest… and day and night shall not cease.”
        {'\n'}
        Genesis 8:22, KJV
      </Note>
    </>
  )
}
