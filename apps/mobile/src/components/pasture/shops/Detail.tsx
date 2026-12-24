/** One seed up close: it grows in a loop, and you choose how many. */
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { PA } from '@biblemates/pasture'
import { shopColors as c, shopIcons } from '../../../theme/pasture/shops'
import { Label } from '../hud/shared'
import { ArtImage } from '../parts/ArtImage'
import { useStage } from '../stage'
import { useFarm } from '../store'
import { at, Price, useShop } from './kit'
import { buySeeds, lower } from './Seeds'

export function Detail({ k, done }: { k: string; done: () => void }) {
  const f = useFarm()
  const shop = useShop()
  const { u } = useStage()
  const still = useReducedMotion()
  const crop = PA.C[k]
  const [n, setN] = useState(1)
  const [bought, setBought] = useState(false)
  const [step, setStep] = useState(0)
  const pop = useSharedValue(1)
  useEffect(() => {
    if (still) return
    const t = setInterval(() => setStep((s) => s + 1), crop.n > 4 ? 620 : 950)
    return () => clearInterval(t)
  }, [still, crop.n])
  const night = still ? crop.n : Math.min(step % (crop.n + 3), crop.n)
  const grown = night === 0 ? 0 : night === crop.n ? 3 : night / crop.n < 0.4 ? 1 : 2
  useEffect(() => {
    if (!still)
      pop.value = withSequence(withTiming(0.85, { duration: 0 }), withTiming(1, { duration: 260 }))
  }, [grown, still, pop])
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }))
  useEffect(() => {
    if (!bought) return
    const t = setTimeout(done, 420)
    return () => clearTimeout(t)
  }, [bought, done])

  const most = Math.max(1, Math.min(24, Math.floor(f.st.coins / crop.price)))
  const count = Math.min(n, most)
  const inSeason = f.inSeason(k)
  const off = f.st.coins < crop.price || !inSeason
  const picks = crop.re ? (crop.picks ? `${crop.picks}×` : '∞') : '1×'
  return (
    <View style={{ flex: 1 }}>
      <View
        style={{
          height: 158 * u,
          backgroundColor: (crop as typeof crop & { bg: string }).bg,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View style={{ position: 'absolute', left: 0, bottom: 0 }}>
          <ArtImage svg={shopIcons.soil} />
        </View>
        <Animated.View style={[{ marginBottom: 16 * u, transformOrigin: 'bottom' }, grow]}>
          <ArtImage svg={PA.plantSvg(k, grown, 108)} size={108} />
        </Animated.View>
      </View>
      <View
        accessible
        accessibilityLabel={`${crop.n} night${crop.n > 1 ? 's' : ''} from seed to ripe`}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 148 * u,
          flexDirection: 'row',
          justifyContent: 'center',
          gap: 5 * u,
        }}
      >
        {Array.from({ length: crop.n + 1 }, (_, i) => (
          <View
            key={i}
            style={{
              width: 16 * u,
              height: 16 * u,
              borderRadius: 8 * u,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: i > night ? c.dot : i === crop.n ? c.done : c.night,
            }}
          >
            <ArtImage svg={i === crop.n ? shopIcons.ok(9) : shopIcons.moonDot} />
          </View>
        ))}
      </View>
      <View style={{ position: 'absolute', left: 18 * u, right: 18 * u, top: 177 * u }}>
        <Label size={19} weight={800} color={c.text} style={{ textAlign: 'center' }}>
          {crop.name}
        </Label>
        <Label
          size={10.5}
          weight={600}
          line={14}
          color={c.sub}
          style={{ textAlign: 'center', marginTop: 3 * u }}
        >
          {`“${crop.tip}”`}
        </Label>
        {crop.eat ? (
          <View
            accessible
            accessibilityLabel={`Gives ${crop.eat} energy when eaten`}
            style={{
              flexDirection: 'row',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 2 * u,
            }}
          >
            <ArtImage svg={PA.bolt(8)} size={8} />
            <Label size={10.5} weight={600} color={c.eaten}>{`+${crop.eat} eaten`}</Label>
          </View>
        ) : null}
      </View>
      <View
        style={{
          position: 'absolute',
          left: 14 * u,
          right: 14 * u,
          top: 238 * u,
          flexDirection: 'row',
          gap: 7 * u,
        }}
      >
        <Fact
          icon={shopIcons.moonBig}
          big={`${crop.n}`}
          small={crop.re ? `then every ${crop.re}` : `night${crop.n > 1 ? 's' : ''} to grow`}
        />
        <Fact icon={PA.coin(40)} big={`${crop.sell}`} small="sells for" />
        <Fact big={picks} small={crop.re ? 'picks per seed' : 'pick per seed'} />
      </View>
      <View
        style={{
          position: 'absolute',
          left: 14 * u,
          right: 14 * u,
          bottom: 30 * u,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 9 * u,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            height: 46 * u,
            borderRadius: 14 * u,
            backgroundColor: c.fact,
          }}
        >
          <Stepper label="Fewer" sign="−" press={() => setN(Math.max(1, count - 1))} />
          <View
            accessible
            accessibilityLabel={`${count} seed${count > 1 ? 's' : ''}`}
            accessibilityLiveRegion="polite"
          >
            <Label
              size={15}
              weight={800}
              color={c.text}
              style={{ minWidth: 22 * u, textAlign: 'center' }}
            >
              {count}
            </Label>
          </View>
          <Stepper label="More" sign="+" press={() => setN(Math.min(most, count + 1))} />
        </View>
        <Price
          big
          style={{ flex: 1 }}
          disabled={off || bought}
          label={
            inSeason
              ? `Buy ${count} ${crop.name}, ${crop.price * count} coins`
              : `On sale in ${lower(crop.s[0])}`
          }
          before={inSeason ? 'Buy' : undefined}
          coin={inSeason}
          text={inSeason ? `${crop.price * count}` : `On sale in ${lower(crop.s[0])}`}
          onPress={(e) => {
            if (buySeeds(shop, f, k, count, at(e))) setBought(true)
          }}
        />
      </View>
    </View>
  )
}

function Fact({ icon, big, small }: { icon?: string; big: string; small: string }) {
  const { u } = useStage()
  return (
    <View
      accessible
      accessibilityLabel={`${big} ${small}`}
      style={{
        flex: 1,
        height: 46 * u,
        borderRadius: 12 * u,
        alignItems: 'center',
        paddingTop: 7 * u,
        backgroundColor: c.fact,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 * u }}>
        {icon ? <ArtImage svg={icon} size={13} /> : null}
        <Label size={13} line={17} color={c.text}>
          {big}
        </Label>
      </View>
      <Label size={8.5} weight={600} color={c.sub}>
        {small}
      </Label>
    </View>
  )
}

function Stepper({ label, sign, press }: { label: string; sign: string; press: () => void }) {
  const { u } = useStage()
  return (
    <Pressable
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: 35 * u, height: 46 * u, alignItems: 'center', justifyContent: 'center' }}
    >
      <Label size={20} color={c.wood}>
        {sign}
      </Label>
    </Pressable>
  )
}
