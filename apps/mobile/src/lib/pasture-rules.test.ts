// `news` (what is new in the bag) is newer than the lab, too.
// Replays four games of 400 moves recorded against the design lab. The rules must end on the same farm, to the last seed.
import { describe, expect, it } from '@jest/globals'
import { Farm, type State } from '@biblemates/pasture'
import games from '../../../../packages/pasture/src/engine/games.json'

type Move = [string, ...any[]]
const MOVES: Record<string, (f: Farm, ...a: any[]) => unknown> = {
  act: (f, c, r) => f.act(c, r),
  tap: (f, c, r) => {
    f.st.tool = 'hand'
    f.tapHand(c, r)
  },
  tool: (f, k) => (f.st.tool = k),
  sel: (f, k) => (f.st.sel = k),
  draw: (f) => f.drawWater(),
  eat: (f, k) => f.eat(k),
  box: (f) => f.boxAll(),
  turn: (f) => f.turn(),
  seed: (f, k, n) => f.buySeed(k, n),
  buytool: (f, k) => f.buyTool(k),
  piece: (f, k) => f.buyPiece(k),
  bread: (f) => f.buyBread(),
  mat: (f, k) => f.buyMat(k),
  order: (f, i) => f.deliver(i),
  feed: (f) => f.feed(),
  egg: (f, i) => f.takeEgg(i),
  goal: (f, n) => f.setGoals(n),
  collect: (f) => f.collect(),
  away: (f, c, r) => f.putAway(c, r),
  buildtap: (f, mode, k, c, r, c2, r2, place, undo) => {
    f.st.tool = 'hand' // opening build mode puts the tool away
    f.undo = []
    f.buildTap(mode, c, r, k)
    if (f.held) {
      f.buildTap(mode, c2, r2, k)
      f.drop(place)
      if (f.held) f.drop(false)
    }
    if (undo) f.undoLast()
  },
}

describe('pasture rules', () => {
  it.each((games as any[]).map((g, i) => [i, g] as const))(
    'game %i ends like the lab',
    (_i, game) => {
      const start = game[0].start as State,
        end = game[game.length - 1] as { end: State; events: unknown[] }
      const f = new Farm(start.fd, JSON.parse(JSON.stringify(start)), () => 0.37)
      f.takesWater = f.thirsty // newer than the lab: there, soil without seeds took no water (tested below)
      for (const [name, ...args] of game.slice(1, -1) as Move[]) MOVES[name](f, ...args)
      const drop = (s: State) => ({ ...JSON.parse(JSON.stringify(s)), tool: 0, news: 0 })
      expect(drop(f.st)).toEqual(drop(end.end))
      expect(f.events).toEqual(end.events)
    },
  )
})

describe('water before sowing', () => {
  /** A farm with six turned tiles in row 5, the can full. */
  const farm = (more: Partial<State> = {}, rnd = () => 0.5) => {
    const f = new Farm(100, null, rnd)
    Object.assign(f.st, { wellok: 1, barn: 1, water: 8, own: { hoe: 1, seed: 1, water: 1 } }, more)
    for (let c = 66; c < 72; c++) f.st.t[`${c},5`] = { s: 1, w: 0 }
    return f
  }
  const ROW = [66, 67, 68, 69, 70, 71]
  const across = (f: Farm, tool: State['tool'], row = ROW) => {
    f.st.tool = tool
    return row.map((c) => (f.useful(c, 5) ? f.act(c, 5).ok : false))
  }

  it.each(['wheat', 'mixed', 'fig'])('any order gives the same %s the same morning', (sel) => {
    const [wetFirst, sownFirst] = (
      [
        ['water', 'seed'],
        ['seed', 'water'],
      ] as const
    ).map((order) => {
      const f = farm({ sel, seeds: { [sel]: 6 }, ch: 5 })
      order.forEach((tool) => expect(across(f, tool)).toEqual(ROW.map(() => true)))
      return f
    })
    expect(wetFirst.st).toEqual({ ...sownFirst.st, tool: 'seed' })
    expect(wetFirst.st).toMatchObject({ water: 2, en: sownFirst.st.en })
    wetFirst.turn()
    sownFirst.turn()
    expect(wetFirst.st.t).toEqual(sownFirst.st.t)
    expect(wetFirst.st.t['66,5']).toMatchObject({ w: 0, p: { g: 1 } })
  })

  it('costs one pour and one energy, once, and dries at dawn', () => {
    const f = farm()
    const { en } = f.st
    across(f, 'water', [66])
    expect(f.st).toMatchObject({ water: 7, en: en - 1 })
    expect(f.useful(66, 5)).toBe(false)
    expect(f.act(66, 5).ok).toBe(false)
    expect(f.st).toMatchObject({ water: 7, en: en - 1 })
    f.turn()
    expect(f.at(66, 5)).toEqual({ s: 1, w: 0 })
  })

  it('an empty can stops halfway and says so', () => {
    const f = farm({ water: 2, well: 8 })
    expect(across(f, 'water')).toEqual([true, true, false, false, false, false])
    expect(f.act(68, 5)).toMatchObject({ ok: false, say: expect.stringMatching(/can is empty/) })
    expect(f.at(68, 5)).toEqual({ s: 1, w: 0 })
  })

  it('out of season the seeds are kept and the soil stays wet', () => {
    const f = farm({ sel: 'pumpkin', seeds: { pumpkin: 1 }, ch: 5 })
    expect(f.inSeason('pumpkin')).toBe(false)
    across(f, 'water', [66])
    f.st.tool = 'seed'
    expect(f.act(66, 5).say).toMatch(/The seeds will keep/)
    expect(f.st.seeds.pumpkin).toBe(1)
    expect(f.at(66, 5)).toEqual({ s: 1, w: 1 })
  })

  it('the wide spout wets three tiles, sown or not, for one energy', () => {
    const f = farm({ spout: 1 })
    f.st.t['66,4'] = { s: 1, w: 0 }
    f.st.t['66,6'] = { s: 1, w: 0, p: { id: 'wheat', g: 0, picks: 0 } }
    const { en } = f.st
    across(f, 'water', [66])
    expect([4, 5, 6].map((r) => f.at(66, r)?.w)).toEqual([1, 1, 1])
    expect(f.st).toMatchObject({ water: 5, en: en - 1 })
  })

  it('nothing but turned soil and crops takes water', () => {
    const f = farm()
    f.st.tool = 'water'
    f.st.t['66,6'] = { d: 'stone', hp: 2 }
    f.st.t['67,6'] = { o: 'path' }
    delete f.st.t['68,6']
    for (const c of [66, 67, 68]) expect(f.act(c, 6).ok).toBe(false)
    expect(f.st.water).toBe(8)
  })
})

describe('what is new in the bag', () => {
  const farm = () => new Farm(100, { coins: 1000, own: { axe: 1, pick: 1 }, ch: 5 }, () => 0.5)

  it('counts what came in, and nothing that has left again', () => {
    const f = farm()
    expect(f.newCount()).toBe(0)
    f.buySeed('wheat', 3)
    f.st.t['66,5'] = { s: 1, p: { id: 'wheat', g: 9, picks: 0 } }
    f.act(66, 5)
    f.buyMat('wood')
    f.buyBread()
    expect([f.newOf('seed', 'wheat'), f.newOf('crop', 'wheat'), f.newOf('mat', 'wood')]).toEqual([
      3, 1, 10,
    ])
    expect(f.newCount()).toBe(15)
    f.boxAll()
    expect(f.newCount()).toBe(14)
    f.st.news = {}
    expect(f.newCount()).toBe(0)
  })

  it('the morning’s free seeds do not bring a number back', () => {
    const f = farm()
    f.gift({ id: 'g', from: 'goal', c: { mixed: 2 } } as never)
    expect(f.newCount()).toBe(2)
    f.st.seeds = {}
    expect(f.newCount()).toBe(0)
    f.turn()
    expect(f.st.seeds.mixed).toBe(4)
    expect(f.newCount()).toBe(0)
  })

  it('a farm saved before this has nothing new', () => {
    expect(new Farm(100, { bag: { wheat: 2 } }).newCount()).toBe(0)
  })
})
