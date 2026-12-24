import { describe, expect, it } from '@jest/globals'
import { BX, COLS, Farm, ROWS, type Tool } from '@biblemates/pasture'
import { openFarm, ui } from '../store'
import { pointers } from './pointers'
import { advance, DONE, GUIDE, guideStep } from './steps'

const FD = 20000
const started = () => {
  const f = new Farm(FD)
  f.st.intro = 1
  f.st.own.axe = 1
  return f
}
const tiles = () =>
  Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => [c, r] as const))
    .flat()
    // nearest the house first, as a player would
    .sort(
      ([a, b], [c, d]) => Math.abs(a - 72) + Math.abs(b - 7) - Math.abs(c - 72) - Math.abs(d - 7),
    )

/** Works tiles with a tool until the step is done. */
function work(f: Farm, tool: Tool) {
  f.st.tool = tool
  const step = f.st.g
  for (const [c, r] of tiles()) {
    if (GUIDE[step]!.have(f) >= GUIDE[step]!.of) return
    // the guide's bread, so a long job never strands the test
    f.st.en = 100
    for (let hit = 0; hit < 4; hit++) if (!f.act(c, r).ok) break
  }
}

describe('the guided start', () => {
  it('plays all 14 steps through the farm', () => {
    const f = started()
    const said: (string | undefined)[] = []
    const next = () => {
      expect(advance(f)).not.toBeNull()
      said.push(guideStep(f)?.t)
    }
    const doing: (() => void)[] = [
      () => work(f, 'axe'),
      () => work(f, 'pick'),
      () => {
        expect(f.startRebuild('barn')).toBe(true)
        f.finishRebuild('barn')
      },
      () => work(f, 'hoe'),
      () => work(f, 'seed'),
      () => {
        if (!f.canRebuild('well')) {
          work(f, 'axe')
          for (const [c, r] of tiles()) {
            if (f.canRebuild('well')) break
            f.st.en = 100
            f.st.tool = f.at(c, r)?.d === 'stone' ? 'pick' : 'axe'
            if (f.at(c, r)?.d) for (let hit = 0; hit < 4; hit++) f.act(c, r)
          }
        }
        expect(f.startRebuild('well')).toBe(true)
        f.finishRebuild('well')
      },
      () => {
        f.st.tool = 'water'
        expect(f.drawWater().ok).toBe(true)
      },
      () => work(f, 'water'),
      () => f.turn(),
      () => {
        for (let night = 0; night < 9 && !Object.values(f.st.t).some((t) => f.ripe(t.p)); night++) {
          f.st.tool = 'water'
          f.st.water = f.cap()
          work(f, 'water')
          f.turn()
        }
        work(f, 'hand')
      },
      () => f.boxAll(),
      () => {
        f.turn()
        f.collect()
      },
      () => void (f.st.cnt.town = 1),
      () => {
        f.st.coins = 500
        expect(f.buySeed('wheat').ok).toBe(true)
      },
    ]
    expect(doing).toHaveLength(14)
    doing.forEach((play, i) => {
      expect(f.st.g).toBe(i)
      expect(advance(f)).toBeNull()
      play()
      next()
    })
    expect(f.st.g).toBe(99)
    expect(guideStep(f)).toBeNull()
    expect(said.filter(Boolean)).toEqual(GUIDE.slice(1).map((g) => g.t))
  })

  it('hands over the pickaxe and says goodbye at the end', () => {
    const f = started()
    f.st.mat = { wood: 50 }
    expect(advance(f)?.line).toBe('That is plenty of wood. Here, take my pickaxe for the stones.')
    expect(f.st.own.pick).toBe(1)
    f.st.g = 13
    f.st.cnt.buy = 1
    expect(advance(f)).toEqual({ line: DONE })
  })

  it('gives Barnaby his own words for a step, or what it asks', () => {
    const f = started()
    expect(guideStep(f)!.line).toBe('Dead trees give the most. Hold to keep swinging.')
    f.st.g = 1
    expect(guideStep(f)!.line).toMatch(/take my pickaxe/)
  })

  it('asks the well for what is missing, and reads the wait at night', () => {
    const f = started()
    f.st.g = 5
    f.st.mat = { wood: 4, stone: 10 }
    expect(guideStep(f)).toMatchObject({ s: 'You still need 6 wood.', tool: 'axe', mat: 'well' })
    f.st.g = 8
    expect(guideStep(f)!.note!()).toMatch(/\d+m$/)
  })

  it('answers a tap on the card with what the step is waiting for', () => {
    openFarm({
      state: { ...started().st, g: 11 },
      clock: { now: Date.UTC(2026, 11, 23, 12), offset: 0, goals: 0, at: Date.now() },
    })
    guideStep(started())!.tap()
    expect(ui().line?.text).toBe('Dead trees give the most. Hold to keep swinging.')
    const f = started()
    f.st.g = 8
    guideStep(f)!.tap()
    expect(ui().line?.text).toMatch(/^Good night\. Morning comes in /)
    f.st.g = 11
    f.st.report = { box: { wheat: 1 }, sum: 5 }
    guideStep(f)!.tap()
    expect(ui().scene).toEqual({ k: 'morning' })
  })
})

describe('where the guide points', () => {
  const view = { place: 'farm' as const, rail: false, cam: 2000 }
  it('at the tool button until the tool is in hand, then at a dead tree', () => {
    const f = started()
    expect(pointers(f, view)).toEqual({ arrow: { at: 'tool' } })
    expect(pointers(f, { ...view, rail: true })).toEqual({})
    f.st.tool = 'axe'
    expect(pointers(f, view).arrow).toMatchObject({ at: 'world' })
  })
  it('at six dashed tiles for the first soil', () => {
    const f = started()
    f.st.g = 3
    f.st.tool = 'hoe'
    const { ghosts } = pointers(f, view)
    expect(ghosts).toHaveLength(6)
    ghosts!.forEach(([c, r]) => expect(f.open(c, r) && !f.at(c, r)).toBe(true))
  })
  it('at the box, up at the road, at the shop in town, and nowhere after the guide', () => {
    const f = started()
    f.st.g = 10
    expect(pointers(f, view).arrow).toEqual({ at: 'world', x: (BX + 0.5) * 28, y: 214 })
    f.st.g = 12
    expect(pointers(f, view)).toEqual({ arrow: { at: 'town' } })
    f.st.g = 13
    expect(pointers(f, { ...view, place: 'town' }).arrow).toMatchObject({ at: 'world', y: 176 })
    f.st.g = 99
    expect(pointers(f, view)).toEqual({})
  })
})
