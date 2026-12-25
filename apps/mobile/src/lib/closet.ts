/**
 * What is in the closet, and whose it is. Every tile asks here. The server keeps it (SQL `sheep_clothes`); this copy on the
 * device answers first, so nothing flashes. No copy: the server has no clothes shop yet, and everyone owns everything.
 */
import { useSyncExternalStore } from 'react'
import type { Clothes } from '@biblemates/pasture'
import { PA } from '@biblemates/pasture/prices'
import { WOOLS } from '../theme/sheep'
import { getMyLook, undress } from './look-store'
import { readSaved, writeSaved } from './quest-store'
import type { SheepLook } from './sheepLook'

export type ClothesKind = 'wool' | 'skin' | 'blush' | 'hat' | 'glasses' | 'neck' | 'ring'
/** What the shop sells. Everything else is always free. */
export type WearKind = 'hat' | 'glasses' | 'neck' | 'wool'
const EXTRAS = ['hat', 'glasses', 'neck'] as const
const isSold = (kind: ClothesKind): kind is WearKind =>
  kind === 'wool' || (EXTRAS as readonly string[]).includes(kind)

/** Only ever found on a season's road (SQL `seasons`): never everyone's, also where there is no clothes shop. */
const FOUND = ['hat:star', 'neck:wreath']

const KEY = 'sheep-clothes:v1'
type Saved = { owner?: string; clothes: Clothes | null }

function load(): Saved {
  try {
    const j = JSON.parse(readSaved(KEY) ?? 'null') as Saved | null
    if (j && (!j.clothes || Array.isArray(j.clothes.have))) return j
  } catch {
    // a corrupt copy: the server knows
  }
  return { clothes: null }
}
let state = load()
const listeners = new Set<() => void>()
const commit = (next: Saved) => {
  state = next
  writeSaved(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

/** Who is signed in (null: nobody). Another account's clothes are forgotten. */
export function bindClothes(userId: string | null) {
  const owner = userId ?? undefined
  if (state.owner !== owner) commit({ owner, clothes: null })
}

/**
 * What the server says is owned, with what is on its way there (`due`; left out by an answer that knows nothing about it).
 * Clothes are never taken back, so a late answer only adds. A purchase that was refused is the one thing that goes again.
 * Whatever the sheep wears and does not own comes off. Null: no clothes shop there.
 */
export function noteClothes(said: Clothes | null) {
  const was = state.clothes
  if (!said) {
    if (was) commit({ ...state, clothes: null })
    return
  }
  const c = withFirst(said)
  const known = !was ? [] : c.due ? was.have.filter((k) => !was.due?.includes(k)) : was.have
  const next: Clothes = {
    have: [...new Set([...c.have, ...known])],
    free: c.free,
    due: c.due ?? was?.due ?? [],
  }
  if (JSON.stringify(next) !== JSON.stringify(was)) commit({ ...state, clothes: next })
  undress(notOwned(getMyLook()))
}

/**
 * The server writes the first wool color down when a look is saved or a dye is bought. Until then it is the one the sheep has:
 * a player who never saved a look owns that too, and no dye may take its place. A dye on its way may be worn already, so what
 * was known before it comes first.
 */
export function withFirst(c: Clothes): Clothes {
  if (woolsOf(c).length) return c
  const was = state.clothes,
    known = was && woolsOf(was).find((k) => !was.due?.includes(k))
  return { ...c, have: [known ?? `wool:${getMyLook().wool}`, ...c.have] }
}

/** What has to change on a look so that it wears only what is owned: none, or the first wool color. */
export function notOwned(look: SheepLook): Partial<SheepLook> {
  const off: Partial<SheepLook> = {}
  for (const kind of EXTRAS) if (!owns(kind, look[kind])) off[kind] = 'none' as never
  if (!owns('wool', look.wool))
    off.wool = woolsOf(state.clothes!)[0]!.slice('wool:'.length) as SheepLook['wool']
  return off
}

const woolsOf = (c: Clothes) => c.have.filter((k) => k.startsWith('wool:'))

export function owns(kind: ClothesKind, id: string): boolean {
  const c = state.clothes
  if (id === 'none' || !isSold(kind)) return true
  if (!c) return !FOUND.includes(`${kind}:${id}`)
  return c.have.includes(`${kind}:${id}`)
}

export const getClothes = () => state.clothes
/** The player's clothes, or null while there is no clothes shop. */
export const useClothes = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    getClothes,
    getClothes,
  )

/** Is there a place for it in the closet? Not for what only a season gives, on a server that has no clothes to give. */
export const inCloset = (kind: ClothesKind, id: string) => !!state.clothes || owns(kind, id)

/** Something was given on a season's road. */
export function addClothes(k: string) {
  const c = state.clothes
  if (c && !c.have.includes(k)) noteClothes({ ...c, have: [...c.have, k] })
}

/** Does this look wear something the server has not heard was bought? It would take that off again. */
export const wearsDue = (c: Clothes | null, look: SheepLook) =>
  !!c?.due?.some((k) => {
    const [kind, id] = k.split(':') as [WearKind, string]
    return look[kind] === id
  })

/** What it costs in Tabitha's shop, in coins. Undefined: not for sale. */
export const priceOf = (kind: ClothesKind, id: string): number | undefined =>
  (PA.E.wear as Record<string, number[]>)[`${kind}:${id}`]?.[0]

const NAMES: Record<string, string> = {
  'hat:straw': 'straw hat',
  'hat:party': 'party hat',
  'hat:flowers': 'flower crown',
  'hat:crown': 'gold crown',
  'hat:star': 'Bethlehem star band',
  'neck:wreath': 'evergreen wreath',
  'glasses:round': 'round glasses',
  'glasses:sun': 'shades',
  'glasses:heart': 'heart glasses',
}
/** "straw hat", "beanie", "butter wool". */
export function clothesName(kind: ClothesKind, id: string): string {
  if (kind === 'wool') return `${WOOLS.find((w) => w.id === id)!.label.toLowerCase()} wool`
  return NAMES[`${kind}:${id}`] ?? id
}
