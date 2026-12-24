/** Noa: the coop, hens and their names, wood and stone. */
import { useEffect, useRef, useState } from 'react'
import { TextInput, View } from 'react-native'
import { Farm, MAX_HENS, NAME_MAX, PA } from '@biblemates/pasture'
import { rubik } from '../../../theme/pasture/stage'
import { shopColors as c } from '../../../theme/pasture/shops'
import { Label } from '../hud/shared'
import { ArtImage } from '../parts/ArtImage'
import { BigButton } from '../parts/BigButton'
import { useStage } from '../stage'
import { close, run, travel, ui, useFarm } from '../store'
import { at, Card, deal, Grid, Heading, Note, Price, Row, useShop } from './kit'

/** The hen being named: a new one of `color`, or hen `id` renamed. */
export type Naming = { color: string; id?: number }

export function Workshop({
  naming,
  setNaming,
}: {
  naming: Naming | null
  setNaming: (n: Naming | null) => void
}) {
  const f = useFarm()
  const shop = useShop()
  const { u } = useStage()
  const { st } = f
  const has = st.bl.some((b) => b.k === 'coop')
  const full = st.hens.length >= MAX_HENS
  const hens = Object.keys(PA.HENC)
  return (
    <>
      {!has ? (
        <Coop />
      ) : naming ? (
        <Name naming={naming} done={() => setNaming(null)} />
      ) : (
        <>
          <Heading right={`${st.hens.length} of ${MAX_HENS} at home`}>CHICKENS</Heading>
          <Grid>
            {hens.map((color) => (
              <Card
                key={color}
                bg={c.henBg}
                art={<ArtImage svg={PA.henP(color, {})} size={78} />}
                button={
                  <Price
                    label={
                      full
                        ? `${PA.HENN[color]}, coop is full`
                        : `Buy ${PA.HENN[color]}, ${PA.E.hen} coins`
                    }
                    text={full ? 'Coop is full' : `${PA.E.hen}`}
                    coin={!full}
                    off={full || st.coins < PA.E.hen}
                    onPress={() => {
                      const res = f.canBuyHen()
                      if (res.ok) {
                        setNaming({ color })
                        shop.top()
                      }
                      shop.talk(res.say!, res.ok)
                    }}
                  />
                }
              >
                <View accessible>
                  <Label size={12} color={c.text}>
                    {PA.HENN[color]}
                  </Label>
                  <Label size={9} weight={600} color={c.sub}>
                    An egg a day
                  </Label>
                </View>
              </Card>
            ))}
          </Grid>
          {st.hens.length ? (
            <View style={{ marginTop: 12 * u }}>
              <Heading>YOUR HENS</Heading>
              {st.hens.map((h) => (
                <Row
                  key={h.id}
                  art={<ArtImage svg={PA.henP(h.c, {})} size={38} />}
                  title={h.n}
                  sub={PA.HENN[h.c]}
                >
                  <Price
                    second
                    style={{ height: 32 * u }}
                    label={`Rename ${h.n}`}
                    text="Rename"
                    onPress={() => {
                      setNaming({ color: h.c, id: h.id })
                      shop.top()
                    }}
                  />
                </Row>
              ))}
            </View>
          ) : null}
        </>
      )}
      <View style={{ marginTop: 12 * u }}>
        <Heading>LUMBER YARD</Heading>
      </View>
      {(['wood', 'stone'] as const).map((m) => {
        const price: number = m === 'wood' ? PA.E.wood10 : PA.E.stone10
        const name = m === 'wood' ? 'Wood' : 'Stone'
        return (
          <Row
            key={m}
            art={<ArtImage svg={PA.mat(m, 38)} size={38} />}
            title={`${name} × 10`}
            sub={`You have ${st.mat[m] || 0}`}
          >
            <Price
              style={{ height: 32 * u }}
              label={`Buy 10 ${name.toLowerCase()}, ${price} coins`}
              text={`${price}`}
              coin
              off={st.coins < price}
              onPress={(e) => {
                const res = deal((farm) => farm.buyMat(m))
                if (res.ok) shop.fly(PA.mat(m, 26), 26, at(e), undefined)
                shop.talk(res.say!, res.ok)
              }}
            />
          </Row>
        )
      })}
      <Note>I have more plans rolled up under the table. One thing at a time.</Note>
    </>
  )
}

function Coop() {
  const f = useFarm()
  const shop = useShop()
  const { u } = useStage()
  const [going, setGoing] = useState(false)
  useEffect(() => {
    if (!going) return
    const t = setTimeout(() => {
      if (!ui().sheet) return // they shut the door themselves
      close('sheet')
      setTimeout(() => travel('farm'), 260)
    }, 900)
    return () => clearTimeout(t)
  }, [going])
  const needs = [
    { name: 'coins', icon: PA.coin(40), have: f.st.coins, n: PA.E.coop },
    { name: 'wood', icon: PA.mat('wood', 20), have: f.st.mat.wood || 0, n: PA.E.coopWood },
    { name: 'stone', icon: PA.mat('stone', 20), have: f.st.mat.stone || 0, n: PA.E.coopStone },
  ]
  const ok = f.canOrderCoop()
  return (
    <>
      <Heading>BUILDINGS</Heading>
      <View
        style={{
          borderRadius: 18 * u,
          backgroundColor: c.white,
          boxShadow: `0 ${3 * u}px 0 ${c.cardEdge}`,
          paddingHorizontal: 14 * u,
          paddingTop: 12 * u,
          paddingBottom: 14 * u,
        }}
      >
        <View
          style={{
            height: 126 * u,
            borderRadius: 13 * u,
            overflow: 'hidden',
            backgroundColor: c.coopSky,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 10 * u,
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: '42%',
              backgroundColor: c.coopGrass,
            }}
          />
          <ArtImage svg={PA.coop({ sea: f.sea() })} size={112} />
        </View>
        <View accessible>
          <Label size={16} color={c.text}>
            Chicken coop
          </Label>
          <Label size={11.5} weight={600} line={16} color={c.soft} style={{ marginBottom: 10 * u }}>
            A home for four hens. Takes three days to build.
          </Label>
        </View>
        <View style={{ flexDirection: 'row', gap: 7 * u, marginBottom: 12 * u }}>
          {needs.map((n) => {
            const ready = n.have >= n.n
            const ink = ready ? c.readyText : c.needText
            const sub = ready ? 'ready' : `you have ${n.have}`
            return (
              <View
                key={n.name}
                accessible
                accessibilityLabel={`${n.n} ${n.name}, ${sub}`}
                style={{
                  flex: 1,
                  borderRadius: 12 * u,
                  paddingVertical: 7 * u,
                  paddingHorizontal: 8 * u,
                  backgroundColor: ready ? c.readyBg : c.needBg,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}>
                  <ArtImage svg={n.icon} size={18} />
                  <Label size={14} color={ink}>
                    {n.n}
                  </Label>
                </View>
                <Label size={9.5} weight={600} line={12} color={ink}>
                  {sub}
                </Label>
              </View>
            )
          })}
        </View>
        <BigButton
          label={ok ? 'Choose a spot' : 'Keep gathering'}
          disabled={!ok || going}
          onPress={() => {
            if (f.st.g < 99) return shop.talk('Settle in first. I will be here.')
            run((farm) => void (farm.st.plan = 'coop'))
            shop.talk('Lovely. Show me where you want it.', true)
            setGoing(true)
          }}
        />
      </View>
    </>
  )
}

/** Coins move only once she has a name. */
function Name({ naming, done }: { naming: Naming; done: () => void }) {
  const f = useFarm()
  const shop = useShop()
  const { u, short } = useStage()
  const old = naming.id ? f.st.hens.find((h) => h.id === naming.id) : undefined
  const [text, setText] = useState(old?.n ?? '')
  const saved = useRef(false)
  const ready = !!Farm.cleanName(text)
  const save = () => {
    if (!ready || saved.current) return
    const res = deal((farm) =>
      old ? farm.renameHen(old.id, text) : farm.buyHen(naming.color, text),
    )
    if (!res.ok) return
    saved.current = true
    if (!old) shop.fly(PA.coin(17), 17, 'chip', undefined, 4)
    shop.talk(res.say!, true)
    done()
  }
  return (
    <View
      style={{
        borderRadius: 18 * u,
        backgroundColor: c.white,
        boxShadow: `0 ${3 * u}px 0 ${c.cardEdge}`,
        paddingHorizontal: 14 * u,
        paddingTop: 12 * u,
        paddingBottom: 14 * u,
      }}
    >
      {/* a short phone has no room for her picture above the keyboard */}
      {!short && (
        <View
          style={{
            height: 126 * u,
            borderRadius: 13 * u,
            backgroundColor: c.henBg,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 10 * u,
          }}
        >
          <ArtImage svg={PA.henP(naming.color, { cls: 'happy' })} size={112} />
        </View>
      )}
      <Label size={16} color={c.text}>
        {old ? 'A new name' : 'What is her name?'}
      </Label>
      <TextInput
        value={text}
        onChangeText={setText}
        onSubmitEditing={save}
        maxLength={NAME_MAX}
        autoFocus
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="done"
        placeholder="Her name"
        placeholderTextColor={c.placeholder}
        accessibilityLabel="Her name"
        maxFontSizeMultiplier={1.2}
        style={{
          height: 46 * u,
          marginTop: 9 * u,
          marginBottom: 13 * u,
          borderWidth: 2 * u,
          borderColor: c.fieldEdge,
          borderRadius: 13 * u,
          backgroundColor: c.field,
          paddingHorizontal: 14 * u,
          fontFamily: rubik[700],
          fontSize: 16 * u,
          color: c.text,
        }}
      />
      <View style={{ flexDirection: 'row', gap: 9 * u }}>
        <Price big second label="Back" text="Back" onPress={done} style={{ flex: 0.6 }} />
        <Price
          big
          style={{ flex: 1 }}
          disabled={!ready}
          label={old ? 'Save' : `Name her for ${PA.E.hen} coins`}
          coin={!old}
          text={old ? 'Save' : `${PA.E.hen}`}
          onPress={save}
        />
      </View>
    </View>
  )
}
