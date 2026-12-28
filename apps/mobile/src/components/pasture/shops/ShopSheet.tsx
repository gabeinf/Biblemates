/** The six shops and our story: one header with its keeper, and each one's shelves under it. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Platform, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useReducedMotion } from 'react-native-reanimated'
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller'
import { PA } from '@biblemates/pasture'
import { stageColors as sc } from '../../../theme/pasture/stage'
import { shopColors as c, shopLook, shopWall } from '../../../theme/pasture/shops'
import { Label } from '../hud/shared'
import { ArtImage } from '../parts/ArtImage'
import { ArtView } from '../parts/ArtView'
import { Coin } from '../parts/Coin'
import { OutlinedTitle } from '../../ui/OutlinedTitle'
import { SoftScroll } from '../../ui/SoftScroll'
import { Sheet } from '../parts/Sheet'
import { useStage } from '../stage'
import {
  close,
  farm,
  hour,
  isNight,
  say,
  setUi,
  travel,
  ui,
  useFarm,
  useUi,
  type ShopKey,
} from '../store'
import { skyAt } from '../world/ground/sky'
import { Detail } from './Detail'
import { Flights, type Flight } from './Flights'
import { Host, type ShopHost } from './kit'
import { greeting, petting, SHOPS } from './lines'
import { Seeds } from './Seeds'
import { Bakery, Market, Story, Tools } from './Stalls'
import { Tailor } from './Tailor'
import { Workshop, type Naming } from './Workshop'

const HEIGHT = 617

/** The six shops and our story. `seed` opens on that seed's detail. */
export function ShopSheet({ open, shop, seed }: { open: boolean; shop: ShopKey; seed?: string }) {
  // every visit starts fresh, and the last one stays on screen while it slides away
  const [visit, setVisit] = useState({ open, n: 0 })
  if (open !== visit.open) setVisit({ open, n: visit.n + (open ? 1 : 0) })
  const goBuild = useGoBuild()
  useClosingTime(open, shop)
  return <Visit key={`${shop}${visit.n}`} open={open} shop={shop} seed={seed} goBuild={goBuild} />
}

/** Home on the cart, then into build mode with `piece` in hand. */
function useGoBuild() {
  const place = useUi((s) => s.place)
  const ride = useUi((s) => s.ride)
  const piece = useRef<{ k: string | null } | null>(null)
  useEffect(() => {
    const held = piece.current
    if (!held || ride || place !== 'farm') return
    piece.current = null
    const { k } = held
    if (!ui().scene && !ui().build)
      setUi({ build: { mode: 'place', k, cat: (k && PA.D[k].cat) || 0 } })
  }, [place, ride])
  return useCallback((k: string | null) => {
    close('sheet')
    setTimeout(() => {
      piece.current = { k }
      travel('farm')
      if (!ui().ride) piece.current = null
    }, 260)
  }, [])
}

/** 10 PM while you are inside: the door shuts. The first trip of the guide is left alone. */
function useClosingTime(open: boolean, shop: ShopKey) {
  const shut = useUi((s) => s.shut)
  const was = useRef(shut)
  const f = useFarm()
  useEffect(() => {
    const before = was.current
    was.current = shut
    if (!open || !shut || before || shop === 'story' || f.st.g < 99) return
    close('sheet')
    say(`Closing time. ${SHOPS[shop].keeper} opens again at 6 AM.`, 4600)
  }, [shut, open, shop, f])
}

type Mood = 'idle' | 'talk' | 'happy'

function Visit({
  open,
  shop,
  seed,
  goBuild,
}: {
  open: boolean
  shop: ShopKey
  seed?: string
  goBuild: (k: string | null) => void
}) {
  const stage = useStage()
  const { u, short } = stage
  const { bottom } = useSafeAreaInsets()
  const still = useReducedMotion()
  const f = useFarm()
  const [h] = useState(hour)
  const night = isNight(h)
  const look = shopLook(shop, night)
  const wall = useMemo(() => shopWall(shop, isNight(h), skyAt(h)), [shop, h])
  const [line, setLine] = useState('')
  const [mood, setMood] = useState<Mood>('idle')
  const [detail, setDetail] = useState(seed ?? null)
  const [last, setLast] = useState(detail)
  if (detail && detail !== last) setLast(detail)
  const [naming, setNaming] = useState<Naming | null>(null)
  const [flights, setFlights] = useState<Flight[]>([])
  const quiet = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const next = useRef(0)
  const scroll = useRef<KeyboardAwareScrollViewRef>(null)

  const talk = useCallback((text: string, happy?: boolean) => {
    setLine(text)
    setMood(happy ? 'happy' : 'talk')
    clearTimeout(quiet.current)
    quiet.current = setTimeout(
      () => setMood('idle'),
      happy ? 1500 : Math.min(2200, text.length * 42),
    )
    // Android reads the live region by itself
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text)
  }, [])
  useEffect(() => {
    const t = setTimeout(() => talk(greeting(shop, hour(), farm().clothes?.free)), 350)
    return () => {
      clearTimeout(t)
      clearTimeout(quiet.current)
    }
  }, [shop, talk])

  // where the sheet's own corner is: the chip and the keeper are placed from it
  const corner = (stage.height - Math.min(HEIGHT, stage.height - stage.top - 22)) * u
  const fly: ShopHost['fly'] = (svg, size, from, to, n = 1, delay = 0) => {
    if (still) return
    const spot = (p: typeof from) =>
      p === 'chip' ? { x: 31 * u, y: corner + 31 * u } : (p ?? { x: 235 * u, y: corner + 119 * u })
    setFlights((all) => [
      ...all,
      ...Array.from({ length: n }, (_, i) => ({
        id: ++next.current,
        svg,
        size,
        from: spot(from),
        to: spot(to),
        delay: delay + i * 60,
      })),
    ])
  }
  const land = useCallback((id: number) => setFlights((all) => all.filter((x) => x.id !== id)), [])
  const host: ShopHost = {
    talk,
    fly,
    top: () => scroll.current?.scrollTo({ y: 0, animated: false }),
  }

  const { title, keeper } = SHOPS[shop]
  return (
    <Host.Provider value={host}>
      <Sheet
        open={open}
        height={HEIGHT}
        label={`${title.toLowerCase()}, ${keeper}`}
        color={look.p}
        light
        covered={!!detail}
      >
        <View style={{ height: 190 * u, overflow: 'hidden' }}>
          <ArtImage svg={wall} size={299} />
          <Pressable
            onPress={() => talk(petting(shop), true)}
            accessibilityRole="button"
            accessibilityLabel={keeper}
            style={{ position: 'absolute', left: 188 * u, top: 72 * u }}
          >
            <ArtView
              svg={PA.keeper[shop]({ night })}
              clip={`keeper/${shop}/${mood}${night ? '/night' : ''}`}
              width={94}
            />
          </Pressable>
          <View
            accessible
            accessibilityLabel={`${f.st.coins} coins`}
            style={{
              position: 'absolute',
              left: 16 * u,
              top: 20 * u,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5 * u,
              borderRadius: 99,
              paddingVertical: 3 * u,
              paddingLeft: 6 * u,
              paddingRight: 10 * u,
              backgroundColor: c.chip,
            }}
          >
            <Coin size={16} />
            <Label size={11} color={c.white}>
              {f.st.coins}
            </Label>
          </View>
          <OutlinedTitle
            size={25}
            maxWidth={168} // up to the keeper
            style={{ position: 'absolute', left: 16 * u, top: 50.8 * u }}
          >
            {title}
          </OutlinedTitle>
          <View
            accessibilityLiveRegion="polite"
            pointerEvents="none"
            style={{ position: 'absolute', left: 16 * u, top: 92 * u, width: 150 * u }}
          >
            <Label
              size={10}
              weight={600}
              line={13.5}
              color={c.white}
              style={{
                textShadowColor: c.lineShadow,
                textShadowOffset: { width: 0, height: u },
                textShadowRadius: 2 * u,
              }}
            >
              {line}
            </Label>
          </View>
        </View>
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            // naming on a short phone takes the header's room, so the field clears the keyboard
            top: (short && naming ? 100 : 160) * u,
            borderTopLeftRadius: 16 * u,
            borderTopRightRadius: 16 * u,
            backgroundColor: look.p,
            paddingTop: 12 * u,
          }}
        >
          {shop === 'tailor' ? (
            <Tailor />
          ) : (
            <SoftScroll
              as={KeyboardAwareScrollView}
              color={look.p}
              ref={scroll}
              bottomOffset={(46 + 13 + 20) * u}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingTop: 4 * u,
                paddingHorizontal: 12 * u,
                paddingBottom: 40 * u + bottom,
              }}
            >
              {shop === 'barn' ? (
                <Seeds open={setDetail} />
              ) : shop === 'smith' ? (
                <Tools />
              ) : shop === 'bakery' ? (
                <Bakery />
              ) : shop === 'market' ? (
                <Market goBuild={goBuild} />
              ) : shop === 'carp' ? (
                <Workshop naming={naming} setNaming={setNaming} />
              ) : (
                <Story />
              )}
            </SoftScroll>
          )}
        </View>
      </Sheet>
      {last && (
        <Sheet
          open={open && !!detail}
          height={404}
          label={PA.C[last].name}
          color={sc.sheet}
          dim={false}
          onClose={() => setDetail(null)}
        >
          <Detail key={last} k={last} done={() => setDetail(null)} />
        </Sheet>
      )}
      {open && <Flights items={flights} land={land} />}
    </Host.Provider>
  )
}
