/** What is in the closet, and whose it is. Every tile asks here. */
import { PA } from '@biblemates/pasture/prices'

export type ClothesKind = 'wool' | 'skin' | 'blush' | 'hat' | 'glasses' | 'neck' | 'ring'

/** Everyone owns everything until the clothes shop opens. */
export const owns = (_kind: ClothesKind, _id: string): boolean => true

/** What it costs in the pasture's clothes shop, in coins. Undefined: not for sale. */
export const priceOf = (kind: ClothesKind, id: string): number | undefined =>
  (kind === 'wool' ? PA.E.clothes.dye : PA.E.clothes[id]) || undefined
