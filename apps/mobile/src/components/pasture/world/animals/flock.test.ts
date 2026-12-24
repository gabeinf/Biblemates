import { describe, expect, it } from '@jest/globals'
import { Farm, fresh, PA, type State } from '@biblemates/pasture'
import { cast, free, sleepy, talkOf, ways } from './flock'

const past = (over: Partial<State> = {}) => {
  const st = { ...fresh(3), intro: 1, barn: 1, wellok: 1, g: 99, ch: 5, day: 3, ...over }
  return new Farm(3, st)
}
/** A repeatable stand-in for Math.random. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

describe('the flock', () => {
  it('never walks onto soil, debris or a building', () => {
    const farm = past({ bl: [{ k: 'coop', c: 60, r: 5, d: 3, done: 1 }] })
    for (let r = 3; r < 12; r++)
      for (let c = 62; c < 79; c++) {
        if ((c + r) % 4 === 0) farm.st.t[`${c},${r}`] = { s: 1, w: 0 }
        else if ((c * r) % 7 === 0) farm.st.t[`${c},${r}`] = { d: 'stone' }
        else delete farm.st.t[`${c},${r}`]
      }
    const sheep = cast(farm, 'day').filter((m) => m.kind === 'sheep'),
      bad = (c: number, r: number) => {
        const t = farm.at(c, r)
        return farm.kept(c, r) || !!t?.s || !!t?.d
      },
      pick = dice(7)
    expect(sheep).toHaveLength(12)
    let walked = 0
    for (const s of sheep) {
      let { c, r } = s
      expect(bad(c, r)).toBe(false)
      for (let i = 0; i < 200; i++) {
        const all = ways(s.ok, c, r)
        if (!all.length) break
        const to = all[Math.floor(pick() * all.length)]
        // every tile on the way, not only the last one
        for (let d = 1; d <= to.d; d++)
          expect(bad(c + (Math.sign(to.c - c) || 0) * d, r + (Math.sign(to.r - r) || 0) * d)).toBe(
            false,
          )
        ;({ c, r } = to)
        walked++
      }
    }
    expect(walked).toBeGreaterThan(500)
  })

  it('walks over paths and gates and around other pieces', () => {
    const farm = past()
    farm.st.t['70,9'] = { o: 'path' }
    farm.st.t['71,9'] = { o: 'gate' }
    farm.st.t['72,9'] = { o: 'fence' }
    expect([free(farm)(70, 9), free(farm)(71, 9), free(farm)(72, 9)]).toEqual([true, true, false])
    expect(PA.D.path.flat && PA.D.gate.flat).toBeTruthy()
    // the road is for carts
    expect(free(farm)(70, 2)).toBe(false)
  })

  it('keeps a different sheep watching each day', () => {
    const awake = (day: number) =>
      cast(past({ day }), 'late')
        .filter((m) => m.of && !sleepy(m, day, 23.5, 'late'))
        .map((m) => m.name)
    expect(awake(3)).toHaveLength(1)
    expect(awake(4)).toHaveLength(1)
    expect(awake(4)).not.toEqual(awake(3))
  })

  it('is as large as the chapter allows, and waits for the house and the well', () => {
    const count = (over: Partial<State>) =>
      cast(past(over), 'day').filter((m) => m.kind === 'sheep').length
    expect([1, 2, 3, 4, 5].map((ch) => count({ ch }))).toEqual([5, 6, 8, 10, 12])
    expect([count({ barn: 0 }), count({ wellok: 0 }), count({ g: 4 })]).toEqual([0, 1, 2])
  })

  it('has Barnaby by the barn until the road opens, then the townsfolk join him in town', () => {
    const early = cast(past({ g: 4 }), 'day')
    expect(early.find((m) => m.name === 'Barnaby')!.c).toBeGreaterThan(70)
    expect(early.some((m) => m.f.w === 'town')).toBe(false)
    const late = cast(past({ ch: 3 }), 'day')
    expect(late.find((m) => m.name === 'Barnaby')!.c).toBeLessThan(14)
    expect(late.filter((m) => m.f.w === 'town').map((m) => m.name)).toEqual([
      'Pip',
      'Zeke',
      'Hazel',
    ])
    expect(late.find((m) => m.name === 'Jordan')).toBeDefined()
  })

  it('speaks by the hour, with verses straight from the art library', () => {
    const farm = past(),
      clover = cast(farm, 'day').find((m) => m.name === 'Clover')!.f
    expect(PA.NIGHTTALK).toContainEqual(
      (({ line, verse, ref }) => [line, verse, ref])(talkOf(clover, farm, 'late', true)),
    )
    expect(talkOf(clover, farm, 'late', true).role).toBe('Half asleep')
    expect(talkOf(clover, farm, 'late', false)).toMatchObject({
      line: PA.WATCHTALK[0],
      role: 'On watch',
    })
    expect(clover.t).toContainEqual(
      (({ line, verse, ref }) => [line, verse, ref])(talkOf(clover, farm, 'day', false)),
    )
  })
})
