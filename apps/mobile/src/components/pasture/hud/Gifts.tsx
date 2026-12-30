/** Rewards from the rest of the app fly into the bag, whenever nothing else has the screen. Then Barnaby
    mentions the present that waits at Tabitha's. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'react-native-reanimated'
import { PA } from '@biblemates/pasture'
import { Flights, type Flight } from '../shops/Flights'
import { useStage } from '../stage'
import { giftsReady, giftWaits, landGifts, spot, tellOfGift, useUi } from '../store'

/** Only the optional shop reminder waits. */
const REMINDER_MS = 700
const SIZE = 34
/** At most this many packets of one crop in the air. */
const MANY = 3

export function Gifts({ focused }: { focused: boolean }) {
  const { u, height } = useStage()
  const still = useReducedMotion()
  const ready = useUi(giftsReady)
  const remind = useUi(giftWaits)
  const [items, setItems] = useState<Flight[]>([])
  const next = useRef(0)
  useEffect(() => {
    if (!focused) return
    if (!ready) {
      if (!remind) return
      const timer = setTimeout(tellOfGift, REMINDER_MS)
      return () => clearTimeout(timer)
    }
    const packs = landGifts()
    const bag = spot('tool')
    if (!packs || !bag || still) return
    const from = { x: 149 * u, y: height * 0.36 * u },
      to = { x: (bag.x + bag.w / 2) * u, y: (bag.y + bag.h / 2) * u }
    setItems(
      packs
        .flatMap((p) => Array.from({ length: Math.min(MANY, p.n) }, () => p.k))
        .map((k, i) => ({
          id: ++next.current,
          svg: PA.D[k] ? PA.decor(k, SIZE) : PA.packet(k, SIZE),
          size: SIZE,
          from,
          to,
          delay: i * 140,
        })),
    )
  }, [focused, ready, remind, still, u, height])
  const land = useCallback((id: number) => setItems((all) => all.filter((x) => x.id !== id)), [])
  return focused && items.length ? <Flights items={items} land={land} /> : null
}
