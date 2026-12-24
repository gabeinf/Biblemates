/** What is in the bag, in the order it is shown. */
import { PA, type Farm, type Tool } from '@biblemates/pasture'
import { AXE, HOE, PICK } from '../../../theme/pasture/sheets'

export type Item = {
  t: 'seed' | 'crop' | 'food' | 'decor' | 'mat' | 'tool'
  k: string
  n: number
  name: string
  svg: string
  /** What one is worth, for the sort by value. */
  v: number
  d: string
}

export function bagItems(f: Farm): Item[] {
  const { st } = f,
    { C, D } = PA
  const seeds = ['mixed', ...PA.ORDER]
    .filter((k: string) => st.seeds[k])
    .map((k: string): Item => ({
      t: 'seed',
      k,
      n: st.seeds[k],
      name: C[k].name,
      svg: PA.packet(k, 33),
      v: C[k].price,
      d: C[k].mix
        ? `Grows into ${f
            .mixPool()
            .map((i) => C[i].name.toLowerCase())
            .join(', ')
            .replace(/, ([^,]*)$/, ' or $1')}`
        : `${C[k].s.map((i) => PA.SEASONS[i].name).join(', ')}. ${C[k].n} night${C[k].n > 1 ? 's' : ''}${C[k].re ? ', then keeps giving' : ''}`,
    }))
  const crops = PA.goods()
    .filter((k: string) => st.bag[k])
    .map((k: string): Item => ({
      t: 'crop',
      k,
      n: st.bag[k],
      name: C[k].name,
      svg: PA.produce(k, 38),
      v: C[k].sell,
      d: `Sells for ${C[k].sell} each${C[k].eat ? `, or eat for ${C[k].eat} energy` : '. Not for eating raw'}`,
    }))
  const bread: Item[] = st.bread
    ? [
        {
          t: 'food',
          k: 'bread',
          n: st.bread,
          name: 'Hattie’s bread',
          svg: PA.bread(33),
          v: 25,
          d: 'Gives 30 energy',
        },
      ]
    : []
  const decor = Object.keys(D)
    .filter((k) => st.decor[k])
    .map((k): Item => ({
      t: 'decor',
      k,
      n: st.decor[k],
      name: D[k].name,
      svg: PA.decor(k, 33),
      v: D[k].price / (D[k].pack || 1),
      d: D[k].tip ?? '',
    }))
  const mats = ['wood', 'stone']
    .filter((k) => st.mat[k] > 0)
    .map((k): Item => ({
      t: 'mat',
      k,
      n: st.mat[k],
      name: k === 'wood' ? 'Wood' : 'Stone',
      svg: PA.mat(k, 38),
      v: 1,
      d: k === 'wood' ? 'From dead trees and stumps' : 'From breaking stones',
    }))
  const tool = (k: Tool, name: string, svg: string, d: string): Item => ({
    t: 'tool',
    k,
    n: 1,
    name,
    svg,
    v: 0,
    d,
  })
  const tools = [
    tool(
      'hoe',
      st.wide ? 'Wide hoe' : 'Hoe',
      HOE,
      st.wide ? 'Digs three tiles at once' : 'Digs soil and pulls weeds',
    ),
    tool(
      'axe',
      st.sharp ? 'Steel axe' : 'Axe',
      AXE,
      st.sharp ? 'Clears a stump in one swing' : 'Chops stumps in three swings',
    ),
    tool(
      'pick',
      st.sharp ? 'Steel pickaxe' : 'Pickaxe',
      PICK,
      `${st.sharp ? 'Breaks a stone in one swing' : 'Breaks stones in two swings'}. Smooths empty soil`,
    ),
    tool(
      'water',
      ['Tin can', 'Copper can', 'Iron can', 'Brass can'][st.can],
      PA.can(st.water, f.cap(), 33),
      `${st.water} of ${f.cap()} pours left. Refill at the well${st.spout ? ', wide spout' : ''}`,
    ),
  ].filter((x) => st.own[x.k])
  return [...seeds, ...crops, ...bread, ...decor, ...mats, ...tools]
}

export const isHeld = (f: Farm, x: Item) =>
  (x.t === 'seed' && f.st.tool === 'seed' && f.st.sel === x.k) ||
  (x.t === 'tool' && f.st.tool === x.k)
