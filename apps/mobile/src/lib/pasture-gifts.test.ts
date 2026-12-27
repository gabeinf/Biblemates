// Rewards as packets for the farm: which crop a gift holds, and what collecting one does to the farm.
import { describe, expect, it } from '@jest/globals'
import {
  Farm,
  fresh,
  giftLine,
  giftPacket,
  giftPacks,
  knowsGift,
  packWords,
  PA,
  type State,
} from '@biblemates/pasture'

const { C, LEN } = PA
const WEEK = ['read-word', 'pray', 'circle-fire', 'all'].map((q) => `weekly:2026-12-20:${q}`)
const seasonOf = (day: number) => Math.floor((day - 1) / LEN) % 4
/** Every day of two years, in every chapter. */
const everywhere = Array.from({ length: 5 }, (_, ch) =>
  Array.from({ length: LEN * 8 }, (_, d) => ({ day: d + 1, ch: ch + 1 })),
).flat()

describe('what a packet holds', () => {
  it('is an unlocked crop that still ripens this season, or, when none can, one of the next', () => {
    for (const at of everywhere)
      for (const [kind, id] of [
        ['good', `crate:${at.day}:2`],
        ['rich', WEEK[0]],
      ] as const) {
        const p = giftPacket(kind, id, at),
          left = LEN - ((at.day - 1) % LEN),
          can = (PA.seasonal(seasonOf(at.day)) as string[]).filter(
            (k) => (C[k].ch ?? 1) <= at.ch && !C[k].tree && C[k].n <= left,
          )
        expect([at, C[p.k].tree, (C[p.k].ch ?? 1) <= at.ch]).toEqual([at, undefined, true])
        expect([at, !!p.later]).toEqual([at, !can.length])
        if (p.later) expect(C[p.k].s).toContain((seasonOf(at.day) + 1) % 4)
        else expect([at, can.includes(p.k)]).toEqual([at, true])
      }
  })

  it('rich is the best there is, good is from the middle', () => {
    const spring = { day: 1, ch: 3 } // twelve crops, wheat 10 to strawberries 90
    expect(WEEK.map((id) => giftPacket('rich', id, spring).k)).toEqual([
      'strawberry',
      'cabbage',
      'lily',
      'beans',
    ])
    const good = new Set(
      Array.from({ length: 40 }, (_, i) => giftPacket('good', `crate:${i}:2`, spring).k),
    )
    expect([...good].sort()).toEqual(['flax', 'garlic', 'lettuce', 'onion'])
  })

  it('the packets of one week always differ', () => {
    for (const at of everywhere)
      expect([at, new Set(WEEK.map((id) => giftPacket('rich', id, at).k)).size]).toEqual([at, 4])
  })

  it('never changes for the same gift, and any chapter may get a tree', () => {
    const at = { day: 5, ch: 1 }
    expect(giftPacket('good', 'crate:2026-12-24:2', at)).toEqual(
      giftPacket('good', 'crate:2026-12-24:2', at),
    )
    const trees = Array.from({ length: 60 }, (_, i) => giftPacket('tree', `weekly:${i}:all`, at).k)
    expect(new Set(trees).size).toBe(5)
    for (const k of trees) expect(C[k].tree).toBeTruthy()
  })

  it('has words for every crop', () => {
    expect(packWords({ k: 'mixed', n: 1 })).toBe('1 mixed seed')
    expect(packWords({ k: 'strawberry', n: 5 })).toBe('5 strawberry seeds')
    expect(packWords({ k: 'tomato', n: 1 })).toBe('1 tomato seed')
    expect(packWords({ k: 'saffron', n: 5 })).toBe('5 saffron crocus seeds')
    expect(packWords({ k: 'fig', n: 1 })).toBe('1 fig tree sapling')
  })
})

describe('the line for gifts that land', () => {
  it('says where they are from and what they are', () => {
    expect(giftLine('session', [{ k: 'mixed', n: 3 }], 0, 1)).toBe(
      'From your quests: 3 mixed seeds.',
    )
    expect(
      giftLine(
        'weekly',
        [
          { k: 'melon', n: 5 },
          { k: 'corn', n: 5 },
          { k: 'fig', n: 1 },
        ],
        0,
        15,
      ),
    ).toBe('From your week: 5 melon seeds, 5 corn seeds and 1 fig tree sapling.')
    expect(giftLine('quest', [{ k: 'mixed', n: 1 }], 50, 1)).toBe(
      'From your crates: 1 mixed seed and 50 coins.',
    )
  })
  it('names every place a reward comes from', () => {
    const from = (source: string) => giftLine(source, [{ k: 'mixed', n: 1 }], 0, 1)
    expect(
      ['goal', 'session', 'quest', 'weekly', 'reading', 'lesson', 'reflection'].map(from),
    ).toEqual([
      'From your goals: 1 mixed seed.',
      'From your quests: 1 mixed seed.',
      'From your crates: 1 mixed seed.',
      'From your week: 1 mixed seed.',
      'From your reading: 1 mixed seed.',
      'From your first lesson: 1 mixed seed.',
      'From your reflections: 1 mixed seed.',
    ])
  })
  it('says so when a packet is for the next season', () => {
    expect(giftLine('quest', [{ k: 'barley', n: 1, later: true }], 0, 42)).toBe(
      'From your crates: 1 barley seed. The barley ones grow in winter. They will keep.',
    )
  })
  it('lets Barnaby trade in the old seeds', () => {
    expect(giftLine('old', [{ k: 'mixed', n: 12 }], 0, 1)).toMatch(
      /^Barnaby: .*old seeds.*12 mixed seeds/,
    )
  })
})

describe('collecting', () => {
  const farm = (more: Partial<State> = {}) =>
    new Farm(20810, { ...fresh(20810), coins: 640, ...more })

  it('puts the packets in the bag, with an event the server can check', () => {
    const f = farm({ seeds: { mixed: 2 } })
    f.gift({ id: 'crate:2026-12-24:1', from: 'quest', c: { mixed: 2 } })
    f.gift({ id: WEEK[1], from: 'weekly', c: { rich: 5 } })
    f.gift({ id: WEEK[3], from: 'weekly', c: { tree: 1 } })
    const [rich] = giftPacks({ id: WEEK[1], c: { rich: 5 } }, { day: 1, ch: 1 }),
      [tree] = giftPacks({ id: WEEK[3], c: { tree: 1 } }, { day: 1, ch: 1 })
    expect(f.st.seeds).toEqual({ mixed: 4, [rich.k]: 5, [tree.k]: 1 })
    expect(f.canPlant(tree.k)).toBe(true) // although its chapter is far away
    expect(f.st.coins).toBe(640)
    expect(f.events).toEqual([
      { t: 'gift', id: 'crate:2026-12-24:1', c: 0, d: 1 },
      { t: 'gift', id: WEEK[1], c: 0, d: 1 },
      { t: 'gift', id: WEEK[3], c: 0, d: 1 },
    ])
  })

  it('puts a decoration with the pieces, ready for build mode, and nobody sells one', () => {
    const f = farm({ own: {} })
    f.gift({ id: 'season:s:5', from: 'season', c: { starlantern: 1 } })
    f.gift({ id: 'season:s:10', from: 'season', c: { manger: 1 } })
    expect(f.st.decor).toEqual({ starlantern: 1, manger: 1 })
    expect(f.st.seeds).toEqual({})
    expect(f.st.own.build).toBe(1)
    expect(f.events.map((e) => [e.t, e.c])).toEqual([
      ['gift', 0],
      ['gift', 0],
    ])
    const [c, r] = f.spot(1, 1, 60)
    expect(f.put(c, r, 'starlantern').ok).toBe(true)
    expect(f.at(c, r)?.o).toBe('starlantern')
    expect(f.put(...f.spot(1, 1, 60), 'starlantern').say).toBe('That was the last one.')
    f.putAway(c, r)
    expect(f.st.decor.starlantern).toBe(1)
    expect(f.buyPiece('manger').ok).toBe(false)
    expect(f.st.coins).toBe(640)
    expect(giftLine('season', giftPacks({ id: 'x', c: { manger: 1 } }, f.st), 0, 1)).toBe(
      'From the season’s road: 1 manger.',
    )
  })

  it('knows what it can take: a gift of a newer app waits', () => {
    expect(knowsGift({ c: { coins: 20, rich: 3, manger: 1 } })).toBe(true)
    expect(knowsGift({ c: { snowman: 1 } as never })).toBe(false)
  })

  it('coins in a gift open no chapter', () => {
    const f = farm()
    f.gift({ id: 'purse', from: 'quest', c: { coins: 500 } })
    expect(f.st).toMatchObject({ coins: 1140, earned: 0 })
    expect(f.chapterReady()).toBe(false)
    expect(f.events).toEqual([{ t: 'gift', id: 'purse', c: 500, d: 1 }])
  })

  it('a repair costs 300 coins, and the chapter stays where it was', () => {
    const f = farm()
    f.st.earned = 90
    expect(f.repair('2026-12-24').ok).toBe(true)
    expect(f.st).toMatchObject({ coins: 340, earned: 90 })
    expect(f.events).toEqual([{ t: 'repair', id: '2026-12-24', c: 300, d: 1 }])
    f.st.coins = 299
    expect(f.repair('2026-12-25').ok).toBe(false)
    expect(f.events).toHaveLength(1)
  })

  it('passes a gifted repair by: it is held already, the rest of the gift lands', () => {
    const f = farm()
    const g = { id: 'r', from: 'weekly', c: { mixed: 1, repair: 1 } }
    expect(knowsGift(g)).toBe(true)
    expect(f.gift(g)).toEqual([{ k: 'mixed', n: 1 }])
  })
})
