/**
 * Rewards from the rest of the app (SQL `pasture_gifts`). The server says what kind and how much; which crop is worked out
 * here from the gift's id and the farm's day and chapter, so a preview, a reload and another phone all say the same.
 */
import { PA } from '../art'

const { C, D } = PA

/** Or one decoration, by its key in `PA.D`. A streak `repair` is held from the moment it is given: the farm only passes it by. */
export type GiftKind =
  | 'mixed'
  | 'good'
  | 'rich'
  | 'tree'
  | 'coins'
  | 'starlantern'
  | 'manger'
  | 'repair'
export type Gift = { id: string; from: string; c: Partial<Record<GiftKind, number>> }
/** `n` packets of crop `k`, or `n` of decoration `k`. `later`: nothing could still ripen this season, so it is one of the next. */
export type Pack = { k: string; n: number; later?: boolean }
/** Where a farm is in its year and story. */
export type FarmAt = { day: number; ch: number }

/** The ends of the ids whose rich packets must differ. */
const RICH = ['read-word', 'pray', 'circle-fire', 'all']
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1_000_003, 7)
const seasonOf = (day: number) => Math.floor((day - 1) / PA.LEN) % 4

/** Cheapest first: what this farm may sow in season `i`, trees aside. */
const crops = (i: number, ch: number) =>
  (PA.seasonal(i) as string[]).filter((k) => (C[k].ch ?? 1) <= ch && !C[k].tree)

/** "Good" is from the middle of the season's crops by value, "rich" from the top. Any chapter may get a tree. */
export function giftPacket(kind: 'good' | 'rich' | 'tree', id: string, at: FarmAt): Pack {
  if (kind === 'tree') {
    const trees = (PA.ORDER as string[]).filter((k) => C[k].tree)
    return { k: trees[hash(id) % trees.length], n: 1 }
  }
  const nights = PA.LEN - ((at.day - 1) % PA.LEN), // the one that ends the season still ripens
    now = crops(seasonOf(at.day), at.ch).filter((k) => C[k].n <= nights),
    next = crops((seasonOf(at.day) + 1) % 4, at.ch).filter((k) => !now.includes(k))
  const pick = (k: string): Pack => ({ k, n: 1, ...(now.includes(k) ? null : { later: true }) })
  if (kind === 'rich') {
    const best = [...now.reverse(), ...next.reverse()]
    return pick(best[Math.max(0, RICH.indexOf(id.split(':').pop()!))])
  }
  const all = now.length ? now : next,
    third = Math.ceil(all.length / 3)
  return pick(all[Math.floor((all.length - third) / 2) + (hash(id) % third)])
}

const pieces = (c: Gift['c']) => (Object.keys(c) as GiftKind[]).filter((k) => D[k])
/** A gift with something this version of the app has never heard of waits for the next one. */
export const knowsGift = (g: Pick<Gift, 'c'>) =>
  Object.keys(g.c).every((k) => ['mixed', 'good', 'rich', 'tree', 'coins', 'repair'].includes(k) || D[k])

/** Everything in a gift but its coins. */
export const giftPacks = (g: Pick<Gift, 'id' | 'c'>, at: FarmAt): Pack[] => [
  ...(g.c.mixed ? [{ k: 'mixed', n: g.c.mixed }] : []),
  ...(['good', 'rich', 'tree'] as const).flatMap((kind) =>
    g.c[kind] ? [{ ...giftPacket(kind, g.id, at), n: g.c[kind] }] : [],
  ),
  ...pieces(g.c).map((k) => ({ k, n: g.c[k]! })),
]

/** The same crop from several gifts is one line. */
export function sumPacks(packs: Pack[]): Pack[] {
  const by = new Map<string, Pack>()
  for (const p of packs) by.set(p.k, { ...p, n: p.n + (by.get(p.k)?.n ?? 0) })
  return [...by.values()]
}

const one = (name: string) =>
  name
    .toLowerCase()
    .replace(/ies$/, 'y')
    .replace(/oes$/, 'o')
    .replace(/([^u])s$/, '$1')
/** "3 mixed seeds", "5 strawberry seeds", "1 fig tree sapling", "1 star lantern". */
export const packWords = ({ k, n }: Pick<Pack, 'k' | 'n'>) =>
  D[k] ? `${n} ${D[k].name.toLowerCase()}` : `${n} ${C[k].mix ? 'mixed' : one(C[k].name)} ${C[k].tree ? 'sapling' : 'seed'}${n === 1 ? '' : 's'}`
/** What to say about a packet of the next season. */
export const laterWords = (k: string, day: number) =>
  `The ${one(C[k].name)} ones grow in ${PA.SEASONS[(seasonOf(day) + 1) % 4].name.toLowerCase()}. They will keep.`

const FROM: Record<string, string> = {
  goal: 'From your goals',
  session: 'From your quests',
  quest: 'From your crates',
  lesson: 'From your first lesson',
  reading: 'From your reading',
  reflection: 'From your reflections',
  weekly: 'From your week',
  season: 'From the season’s road',
}
export const giftFrom = (from: string) => FROM[from] ?? 'For your farm'

/** The line for gifts that land together: "From your quests: 3 mixed seeds." */
export function giftLine(from: string, packs: Pack[], coins: number, day: number): string {
  if (from === 'old')
    return `Barnaby: “I traded in your old seeds. ${packWords(packs[0])} for you. They are in your bag.”`
  const what = [...packs.map(packWords), ...(coins ? [`${coins} coins`] : [])]
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1')
  const late = packs.find((p) => p.later)
  return `${giftFrom(from)}: ${what}.${late ? ` ${laterWords(late.k, day)}` : ''}`
}
