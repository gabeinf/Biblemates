// The pasture's prices live in packages/pasture and in SQL, which charges them. This fails when one moves without the other.
import { describe, expect, it, jest } from '@jest/globals'
import { PA } from '@biblemates/pasture/prices'
import { REPAIR_COINS } from './shared-streak'

const { readFileSync } = jest.requireActual('node:fs') as {
  readFileSync: (path: string, encoding: string) => string
}
const sql = readFileSync('../../supabase/migrations/20261224120000_pasture.sql', 'utf8')
const gifts = readFileSync('../../supabase/migrations/20261225130000_pasture_gifts.sql', 'utf8')
const clothes = readFileSync('../../supabase/migrations/20261225140000_sheep_clothes.sql', 'utf8')
const streak = readFileSync('../../supabase/migrations/20261225160000_shared_streak.sql', 'utf8')
const rows = new Map(
  [...(sql + gifts + clothes + streak).matchAll(/^ {2}\('(\w+)', '([\w:]+)', (\w+), (\w+), (\d+)\)/gm)].map(
    (m) => [`${m[1]}:${m[2]}`, [m[3], m[4], m[5]].map((v) => (v === 'null' ? null : Number(v)))],
  ),
)
expect(rows.get('one:freeze')).toBeDefined()
rows.delete('one:freeze') // sold once; the shared streak takes it off the list
const { C, D, E, PIECES } = PA
const SOLD = PIECES.filter((k) => D[k].price)

describe('pasture prices: package = SQL', () => {
  it('crops', () => {
    for (const k of Object.keys(C)) {
      const price = C[k].mix || k === 'egg' ? null : C[k].price
      expect([k, rows.get(`crop:${k}`)]).toEqual([k, [price, C[k].sell || null, C[k].ch ?? 1]])
    }
  })
  it('building pieces', () => {
    for (const k of SOLD) expect([k, rows.get(`piece:${k}`)?.[0]]).toEqual([k, D[k].price])
    expect(PIECES.filter((k) => !D[k].price && !rows.has(`piece:${k}`))).toEqual(['manger', 'starlantern'])
  })
  it('tools, materials, bread, hens, the coop and a repair', () => {
    const want = {
      ...Object.fromEntries(E.can.map((c: number, i: number) => [`tool:can${i + 1}`, c])),
      'tool:sharp': E.sharp,
      'tool:wide': E.wide,
      'tool:spout': E.spout,
      'mat:wood': E.wood10,
      'mat:stone': E.stone10,
      'one:bread': E.bread,
      'one:hen': E.hen,
      'one:coop': E.coop,
      'one:repair': E.repair,
    }
    for (const [k, price] of Object.entries(want)) expect([k, rows.get(k)?.[0]]).toEqual([k, price])
    expect(rows.size).toBe(
      Object.keys(C).length + SOLD.length + Object.keys(want).length + Object.keys(E.wear).length,
    )
  })
  it('the freeze is gone, and the app asks the price of a repair', () => {
    expect(streak).toContain("delete from public.pasture_prices where kind = 'one' and k = 'freeze'")
    expect(REPAIR_COINS).toBe(E.repair)
  })
  it('clothes, and the chapter that opens each', () => {
    for (const [k, [price, ch]] of Object.entries(E.wear as Record<string, number[]>))
      expect([k, rows.get(`wear:${k}`)]).toEqual([k, [price, null, ch]])
    expect(E.wear['hat:halo']).toBeUndefined()
  })
  it('chapter goals and Hattie’s order sizes', () => {
    // every version of pasture_commit
    for (const s of [sql, gifts, clothes, streak]) {
      expect(s).toContain(`array[${E.goal.slice(1).join(', ')}]`)
      expect(s).toContain(`array[${E.ordBase.slice(1).join(', ')}]`)
      expect(s).toContain(`p.sell * n * ${E.ordMul}`)
    }
  })
})
