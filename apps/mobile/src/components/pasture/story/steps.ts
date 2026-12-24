/** The guided start: Barnaby's 14 steps as data, checked against the farm. No screen in here. */
import { COSTS, PA, total, type Farm, type Tile, type Tool } from '@biblemates/pasture'
import { storyIcons as icons } from '../../../theme/pasture/story'
import { say, setUi, toDawn } from '../store'

type Of<T> = T | ((f: Farm) => T)
type Step = {
  k?: string
  t: string
  s: Of<string>
  icon: Of<string>
  have: (f: Farm) => number
  of: number
  /** What Barnaby says as the step begins. */
  b?: Of<string>
  tool?: Of<Tool | undefined>
  /** Where the arrow points: a tile that matches, or six spots for new soil. */
  at?: 'ghost' | ((t: Tile, f: Farm) => boolean)
  obj?: 'barn' | 'well' | 'box'
  mat?: 'barn' | 'well'
  shop?: boolean
  note?: (f: Farm) => string
  start?: (f: Farm) => void
}

/** What the well still asks for. */
const need = (f: Farm) =>
  [
    Math.max(0, COSTS.well[0] - (f.st.mat.wood || 0)),
    Math.max(0, COSTS.well[1] - (f.st.mat.stone || 0)),
  ] as const
const some = (wood: number, stone: number) =>
  [wood ? `${wood} wood` : '', stone ? `${stone} stone` : ''].filter(Boolean).join(' and ')
const wooded = (t: Tile) => t.d === 'tree' || t.d === 'stump'
const rock = (t: Tile) => t.d === 'stone'
const ripeNow = (t: Tile, f: Farm) => !!t.p && f.ripe(t.p)

export const GUIDE: Step[] = [
  {
    mat: 'barn',
    t: 'Chop 50 wood',
    s: 'Dead trees give the most. Hold to keep swinging.',
    icon: () => PA.mat('wood', 28),
    have: (f) => f.st.mat.wood || 0,
    of: 50,
    tool: 'axe',
    at: wooded,
  },
  {
    mat: 'barn',
    t: 'Break 25 stone',
    s: 'Open Tools and switch to the pickaxe.',
    icon: () => PA.mat('stone', 28),
    have: (f) => f.st.mat.stone || 0,
    of: 25,
    tool: 'pick',
    at: rock,
    start: (f) => void (f.st.own.pick = 1),
    b: 'That is plenty of wood. Here, take my pickaxe for the stones.',
  },
  {
    mat: 'barn',
    k: 'barn',
    t: 'Rebuild the house',
    s: 'You have everything. Tap the ruins.',
    icon: icons.hammer,
    have: (f) => f.st.barn,
    of: 1,
    obj: 'barn',
    b: 'That will do it! Tap the ruins when you are ready.',
  },
  {
    t: 'Turn 6 tiles of soil',
    s: 'Pick the hoe and drag across the grass.',
    icon: icons.hoe,
    have: (f) => f.st.cnt.dig!,
    of: 6,
    tool: 'hoe',
    at: 'ghost',
  },
  {
    t: 'Plant 6 wheat',
    s: 'Take your seeds and drag along the soil.',
    icon: () => PA.packet('wheat', 22),
    have: (f) => f.st.cnt.plant!,
    of: 6,
    tool: 'seed',
    at: (t) => !!t.s && !t.p,
    b: 'Lovely straight rows. Now the seeds.',
  },
  {
    mat: 'well',
    k: 'well',
    t: 'Fix the well',
    s: (f) => {
      const left = some(...need(f))
      return left ? `You still need ${left}.` : 'Seeds need water. Tap the broken well.'
    },
    icon: icons.drop,
    have: (f) => f.st.wellok,
    of: 1,
    tool: (f) => {
      const [w, s] = need(f)
      return w ? 'axe' : s ? 'pick' : undefined
    },
    at: (t, f) => {
      const [w, s] = need(f)
      return w ? wooded(t) : s ? rock(t) : false
    },
    obj: 'well',
    b: (f) => {
      const kept = some(f.st.mat.wood || 0, f.st.mat.stone || 0)
      return kept
        ? `They will want water, and the well is broken. Good thing you saved ${kept}!`
        : 'They will want water. The well is not what it was, I am afraid.'
    },
  },
  {
    k: 'fill',
    t: 'Fill the can',
    s: 'Take the can, then tap the well.',
    icon: () => PA.can(8, 8, 31),
    have: (f) => f.st.cnt.fill!,
    of: 1,
    tool: 'water',
    obj: 'well',
  },
  {
    t: 'Water your wheat',
    s: 'One pour each, once a day.',
    icon: () => PA.can(6, 8, 31),
    have: (f) => f.st.cnt.water!,
    of: 6,
    tool: 'water',
    at: (t, f) => f.thirsty(t),
  },
  {
    k: 'night',
    t: 'Let it grow',
    s: 'Crops grow overnight. Come back in the morning.',
    icon: icons.moon,
    have: (f) => f.st.cnt.night!,
    of: 1,
    note: toDawn,
    b: 'And that is the hard part done. The night does the rest.',
  },
  {
    t: 'Pick the wheat',
    s: 'Drag across the golden ones, empty hands or not.',
    icon: () => PA.produce('wheat', 28),
    // all six, or all there is left standing ripe
    have: (f) =>
      f.st.cnt.pick && !Object.values(f.st.t).some((t) => ripeNow(t, f)) ? 6 : f.st.cnt.pick!,
    of: 6,
    at: ripeNow,
  },
  {
    k: 'box',
    t: 'Fill the market box',
    s: 'Tap the box, then “Put everything in”.',
    icon: () => PA.box().replace('width="60" height="52"', 'width="32" height="28"'),
    have: (f) => (total(f.st.box) || f.st.report || f.st.earned ? 1 : 0),
    of: 1,
    obj: 'box',
    b: 'Your first harvest! Put it in the box by your house.',
  },
  {
    k: 'sell',
    t: 'Sell it overnight',
    s: (f) =>
      f.st.report
        ? 'Barnaby is back. Tap the box for your coins.'
        : 'Barnaby hauls the box to market while you sleep.',
    icon: () => PA.coin(27),
    have: (f) => (f.st.earned ? 1 : 0),
    of: 1,
    note: (f) => (f.st.report ? 'Open' : toDawn()),
    obj: 'box',
  },
  {
    k: 'town',
    t: 'Ride to town',
    s: 'Barnaby reopened his seed shop. Tap Town.',
    icon: () => PA.front('bakery').replace('width="100" height="104"', 'width="28" height="29"'),
    have: (f) => f.st.cnt.town!,
    of: 1,
    b: 'My shop is open again! Come and see me in town.',
  },
  {
    k: 'buy',
    t: 'Buy new seeds',
    s: 'Barnaby’s shop is the red barn.',
    icon: () => PA.packet('carrot', 22),
    have: (f) => f.st.cnt.buy!,
    of: 1,
    shop: true,
  },
]

const read = <T>(v: Of<T>, f: Farm) => (typeof v === 'function' ? (v as (f: Farm) => T)(f) : v)

/** What Hud's guide card shows. `mat`: the wood and stone bars of the house or the well. `note` replaces have/of (a wait). */
export type GuideStep = {
  k?: string
  t: string
  s: string
  icon: string
  have: number
  of: number
  tool?: Tool
  mat?: 'barn' | 'well'
  note?: () => string
  /** What Barnaby says about it when asked. */
  line: string
  /** A tap on the card. */
  tap: () => void
}

/** The step the player is on, or null after the last one. */
export function guideStep(f: Farm): GuideStep | null {
  const g = GUIDE[f.st.g]
  if (!g) return null
  const s = read(g.s, f)
  const line = g.b ? read(g.b, f) : s
  return {
    k: g.k,
    t: g.t,
    s,
    icon: read(g.icon, f),
    have: g.have(f),
    of: g.of,
    tool: read(g.tool, f),
    mat: g.mat,
    note: g.note && (() => g.note!(f)),
    line,
    tap: () => {
      if (g.k === 'sell' && f.st.report) setUi({ scene: { k: 'morning' } })
      else if (g.k === 'night' || g.k === 'sell')
        say(`Good night. Morning comes in ${toDawn()}, and everything here will keep.`, 5200)
      else say(line)
    },
  }
}

export const DONE = 'That is everything I know. The pasture is yours now. Farm it any way you like!'

/** Moves on one step if this one is done. Answers what Barnaby says, or null if nothing moved. */
export function advance(f: Farm): { line?: string } | null {
  const g = GUIDE[f.st.g]
  if (!g || g.have(f) < g.of) return null
  const next = GUIDE[f.st.g + 1]
  f.st.g = next ? f.st.g + 1 : 99
  if (!next) return { line: DONE }
  next.start?.(f)
  return { line: next.b && read(next.b, f) }
}
