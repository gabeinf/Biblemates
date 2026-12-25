/** What the keepers say, and the chapters of our story. */
import { PA } from '@biblemates/pasture'
import { isNight, type ShopKey } from '../store'

export const SHOPS: Record<ShopKey, { title: string; keeper: string }> = {
  barn: { title: 'SEED SHOP', keeper: 'Barnaby' },
  smith: { title: 'TOOL SHOP', keeper: 'Tubal' },
  bakery: { title: 'BAKERY', keeper: 'Hattie' },
  market: { title: 'MARKET', keeper: 'Lydia' },
  carp: { title: 'WORKSHOP', keeper: 'Noa' },
  tailor: { title: 'CLOTHES', keeper: 'Tabitha' },
  story: { title: 'OUR STORY', keeper: 'Barnaby' },
}

export const BUY = [
  'Good pick. I would have picked that.',
  'Tuck them in gently.',
  'Those like you already.',
  'Careful, they are ambitious.',
]
export const POOR = 'Not quite enough coins. The box pays at dawn.'
export const LOCKED = 'Not yet. The road to that one is still closed.'
export const PLACED = ['Oh, that will look lovely.', 'It is in your bag.', 'Good eye.']
export const SEWN = [
  'Oh, it suits you. It really does.',
  'I hoped you would pick that one.',
  'There. I only pricked my hoof once.',
]
export const ON_THE_HOUSE = 'Pick one, it’s on the house.'
const PET = [
  'Hee-haw! Ahem. Pardon me.',
  'Left ear. Little lower. There.',
  'You have kind hands for a farmer.',
]
const HI: Record<Exclude<ShopKey, 'barn'>, string[]> = {
  carp: [
    'Sawdust is good for the soul. Not the soup.',
    'What are we building?',
    'I only do one job at a time. I do it properly.',
  ],
  smith: ['Goggles on. What needs fixing?', 'Good steel, fair price.', 'Watch the horns.'],
  bakery: [
    'Fresh out of the oven! I need a few things, dear.',
    'Bring me crops, I pay better than the market.',
    'Mind the flour.',
  ],
  market: [
    'Something pretty for the pasture?',
    'Purple goes with everything.',
    'Buy it here, build it at home.',
  ],
  tailor: [
    'Oh! Hello. I was talking to a button.',
    'I sew for everyone. Even the grumpy ones.',
    'Try anything on. The mirror is kind.',
  ],
  story: ['Every place has a story. This one is ours.'],
}

export const any = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]

export function greeting(k: ShopKey, h: number, gift = false) {
  if (k === 'tailor' && gift) return ON_THE_HOUSE
  if (k !== 'barn') return any(HI[k])
  if (isNight(h)) return 'Up late too? I leave for market soon. Pick something nice.'
  if (h < 11) return 'Morning! I dusted off the good seeds for you.'
  if (h < 17) return 'Afternoon. Take your time, the shade is free.'
  return 'Evening. Anything in the ground by dark grows by dawn.'
}
export const petting = (k: ShopKey) => any(k === 'barn' || k === 'story' ? PET : HI[k])

const earn = (n: number) => ({
  goal: PA.E.goal[n] as number,
  g: `Earn ${(PA.E.goal[n] as number).toLocaleString()} coins`,
})
export const CHAPTERS = [
  {
    t: 'The lamp still on',
    s: 'Barnaby kept one lamp lit and one sack dry. Fill the box for the first time.',
    ...earn(1),
    r: 'New seeds, fresh paint on your house',
  },
  {
    t: 'Water in the well',
    s: 'Word gets around the market: something is growing up there again.',
    ...earn(2),
    r: 'More neighbors in town, berries, vines and the first trees',
  },
  {
    t: 'Smoke in the chimneys',
    s: 'Two families come home to town. Leave the corners of your field for them, the old way.',
    ...earn(3),
    r: 'Vines on the town gate, fig, citron and pomegranate trees',
  },
  {
    t: 'The vineyard gate',
    s: 'Grapes climb the old town gate. Friends from your Circle can stop by.',
    ...earn(4),
    r: 'The long table in the square',
  },
  {
    t: 'The long table',
    s: 'Every lamp lit, every seat taken. The greenest pasture in the valley, again.',
    goal: 0,
    g: 'The pasture is home',
    r: 'The road goes on',
  },
]
