import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fresh, type Gift, type PastureSave, type State } from '@biblemates/pasture'
import { openScene, SCENES } from './scenes'
import { camRange, camStart, stageOf } from './stage'
import {
  arrive,
  canRide,
  camera,
  clock,
  close,
  dawn,
  dim,
  endScene,
  endTest,
  farm,
  farmDay,
  farmNow,
  flush,
  giftsReady,
  giftWaits,
  hasCloset,
  hour,
  landGifts,
  leave,
  light,
  lock,
  lookOut,
  onFx,
  onTap,
  openCloset,
  openFarm,
  phase,
  run,
  say,
  setClock,
  setUi,
  shut,
  sweep,
  tapAt,
  tellOfGift,
  testFarm,
  tick,
  time,
  toDawn,
  stopCloset,
  travel,
  ui,
  visitCloset,
  WAY_LIMIT_MS,
  WAY_MS,
  type Clock,
} from './store'

const DAY = 86_400_000
const at = (iso: string): Clock => ({ now: Date.parse(iso), offset: 0, goals: 0, at: Date.now() })
const NOON = '2026-12-23T12:00:00Z'
const TODAY = 20810 // farm days since 1970, turning at 6 AM
/** A farm past the guide, last played `ago` farm days before NOON. */
const played = (more: Partial<State> = {}, ago = 0): Partial<State> => ({
  ...fresh(TODAY - ago),
  intro: 1,
  barn: 1,
  wellok: 1,
  g: 99,
  own: { axe: 1, water: 1 },
  ...more,
})
const saves: PastureSave[] = []
const kept: string[] = []
const open = (state?: Partial<State> | null, time = NOON) =>
  openFarm({
    state,
    clock: at(time),
    save: (s) => void saves.push(s),
    keep: (s) => void kept.push(s),
  })

beforeEach(() => {
  jest.useFakeTimers()
  saves.length = 0
})
afterEach(() => {
  jest.clearAllTimers()
  jest.useRealTimers()
})

describe('time', () => {
  it('runs on the server clock and the home zone, not on the phone', () => {
    openFarm({ state: played(), clock: { ...at('2026-12-23T03:30:00Z'), offset: 2 * 3600 } })
    expect(hour()).toBeCloseTo(5.5)
    expect(farmDay()).toBe(TODAY - 1) // not yet 6 AM at home
    expect(toDawn()).toBe('0h 30m'.replace('0h ', ''))
    jest.advanceTimersByTime(3600_000)
    expect(hour()).toBeCloseTo(6.5)
    expect(farmDay()).toBe(TODAY)
  })

  it.each([
    [3, 'late', true],
    [6.5, 'dawn', false],
    [12, 'day', false],
    [18, 'gold', false],
    [21, 'eve', false],
    [23, 'late', true],
  ] as const)('%d h is %s, shops shut: %s', (h, p, closed) => {
    expect(phase(h)).toBe(p)
    expect(shut(h)).toBe(closed)
  })
})

describe('one clock for every place', () => {
  const town = { ...played({ place: 'town' }), cnt: { ...fresh(TODAY).cnt, town: 1 } }
  const HOURS = Array.from({ length: 24 }, (_, h) => h)

  it.each(HOURS)('%d:20 is the same on the farm, on the way and in town', (h) => {
    // before 6 AM it is still the farm day of the evening before
    const day = h < 6 ? { fd: TODAY - 1 } : {}
    for (const from of ['farm', 'town'] as const) {
      open(
        { ...(from === 'town' ? town : played()), ...day },
        `2026-12-23T${String(h).padStart(2, '0')}:20:00Z`,
      )
      const now = () => ({ phase: ui().phase, shut: ui().shut, dim: ui().dim })
      const want = { phase: phase(h + 1 / 3), shut: h >= 22 || h < 6, dim: dim(h + 1 / 3) }
      expect([ui().place, now()]).toEqual([from, want])
      expect(light.value).toBeCloseTo(h + 1 / 3)
      const to = from === 'farm' ? 'town' : 'farm'
      travel(to)
      jest.advanceTimersByTime(3000)
      arrive(to)
      expect([ui().place, now()]).toEqual([to, want])
      expect(light.value).toBeCloseTo(h + 1 / 3, 1)
    }
  })

  it('a ride that crosses closing time arrives at shut shops, without waiting for the next tick', () => {
    open(played(), '2026-12-23T21:59:58Z')
    expect(ui().shut).toBe(false)
    travel('town')
    jest.advanceTimersByTime(3000)
    arrive('town')
    expect(ui()).toMatchObject({ place: 'town', shut: true, phase: 'late' })
    expect(light.value).toBeCloseTo(22, 2)
  })
})

describe('run', () => {
  it('plays fx, shows the line, and saves in a moment', () => {
    open(played({ tool: 'axe', en: 100 }))
    const seen = jest.fn()
    const stop = onFx(seen)
    run((f) => f.act(70, 5)) // a tree beside the house
    stop()
    expect(seen).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ t: 'shake' })]),
    )
    expect(saves).toHaveLength(0)
    jest.advanceTimersByTime(600)
    expect(saves).toHaveLength(1)
    run((f) => f.act(72, 7)) // stone: wrong tool
    expect(ui().line?.text).toBe('Stones need the pickaxe.')
    jest.advanceTimersByTime(4000)
    expect(ui().line).toBeNull()
  })

  it('sends coins at once, and each only once', () => {
    open(played({ coins: 100 }))
    run((f) => f.buyBread())
    expect(saves).toHaveLength(1)
    expect(saves[0].ev).toEqual([expect.objectContaining({ t: 'bread' })])
    expect(JSON.parse(saves[0].state).bread).toBe(1)
    flush()
    expect(saves).toHaveLength(1)
  })
})

describe('dawn', () => {
  it('settles three missed days and plays one night', () => {
    open(played({ day: 3 }, 3))
    expect(ui().scene).toEqual({ k: 'night' })
    expect(farm().st.day).toBe(5) // the night itself turns the last one
    run((f) => f.turn())
    endScene()
    expect(farm().st).toMatchObject({ day: 6, fd: TODAY })
    expect(ui().scene).toBeNull()
    expect(light.value).toBeCloseTo(12)
  })

  it.each([
    ['a sheet', { sheet: { k: 'box' } }],
    ['a room', { room: 'house' }],
    ['a talk', { scene: { k: 'story', beats: [] } }],
    ['build mode', { build: { mode: 'place', k: null, cat: 0 } }],
  ] as const)('waits while %s is open', (_, open9) => {
    open(played())
    setUi(open9 as Parameters<typeof setUi>[0])
    jest.advanceTimersByTime(DAY)
    tick()
    expect(farm().st.fd).toBe(TODAY)
    setUi({ sheet: null, room: null, scene: null, build: null })
    tick()
    expect(ui().scene).toEqual({ k: 'night' })
  })

  it('passes 6 AM while the farm is open, and brings a player home from town', () => {
    open(played({ place: 'town' }), '2026-12-23T23:59:00Z')
    expect(dawn()).toBe(false)
    jest.advanceTimersByTime(6.1 * 3600_000)
    tick()
    expect(ui()).toMatchObject({ scene: { k: 'night' }, place: 'farm' })
  })

  it('shows the sale after the night, then the new season, and nothing twice in a row', () => {
    open(played({ box: { wheat: 2 }, day: 14 }, 1))
    run((f) => f.turn())
    endScene()
    expect(ui().scene).toEqual({ k: 'morning' })
    endScene() // closed without collecting
    expect(ui().scene).toEqual({ k: 'season' })
    run((f) => void (f.st.turned = null))
    run((f) => f.collect())
    endScene()
    expect(ui().scene).toBeNull()
    expect(saves.flatMap((s) => s.ev)).toEqual([expect.objectContaining({ t: 'sale' })])
  })
})

describe('the screen', () => {
  it('starts a new player with the story', () => {
    open(null)
    expect(ui()).toMatchObject({ scene: { k: 'intro' }, bar: false })
    endScene()
    expect(ui()).toMatchObject({ scene: null, bar: true })
  })

  it('shows a chapter that was interrupted', () => {
    open(played({ pend: 3 }))
    expect(ui().scene).toEqual({ k: 'chapter', n: 3 })
  })

  it('opens a chapter once its goal is earned and nothing is in the way', () => {
    open(played({ ch: 1, earned: 5000 }))
    expect(ui().scene).toEqual({ k: 'chapter', n: 2 })
  })

  it('opens a second chapter right after the first', () => {
    open(played({ ch: 1, earned: 5000 }))
    run((f) => {
      f.openChapter()
      f.closeChapter()
    })
    endScene()
    expect(ui().scene).toEqual({ k: 'chapter', n: 3 })
  })

  it.each([
    ['a room', () => setUi({ room: 'house' }), () => close('room')],
    ['build mode', () => setUi({ build: { mode: 'move', k: null, cat: 0 } }), () => close('build')],
    ['a sheet', () => setUi({ sheet: { k: 'eat' } }), () => close('sheet')],
    ['a lock', () => lock(true), () => lock(false)],
  ])('opens what waited once %s closes', (_, enter, leave) => {
    open(played())
    enter()
    run((f) => void (f.st.pend = 3))
    expect(ui().scene).toBeNull()
    leave()
    expect(ui().scene).toEqual({ k: 'chapter', n: 3 })
  })

  it('puts the coop plan away without asking again', () => {
    open(played({ plan: 'coop' }))
    expect(ui().build).toMatchObject({ mode: 'coop' })
    close('build')
    expect(ui().build).toBeNull()
  })

  it('hides the tab bar while a tool is held or a sheet is open', () => {
    open(played())
    expect(ui().bar).toBe(true)
    run((f) => void (f.st.tool = 'axe'))
    expect(ui().bar).toBe(false)
    run((f) => void (f.st.tool = 'hand'))
    setUi({ sheet: { k: 'bag' } })
    expect(ui().bar).toBe(false)
    close('sheet')
    expect(ui().bar).toBe(true)
  })

  it('rides to town only once the road is open', () => {
    open(played({ g: 5 }))
    travel('town')
    expect(ui().ride).toBeNull()
    expect(ui().line?.text).toMatch(/road is quiet/)
    open(played())
    travel('town')
    expect(ui().ride).toEqual({ to: 'town' })
    arrive('town')
    expect(ui()).toMatchObject({ ride: null, place: 'town' })
    expect(farm().st).toMatchObject({ place: 'town', cnt: { town: 1 } })
  })

  it('raises the well for a goal finished today, once', () => {
    open(played({ well: 0 }))
    const now = { ...at(NOON), goals: 2 }
    setClock(now)
    expect(farm().st.well).toBe(farm().cap() * 2)
    expect(ui().line?.text).toMatch(/2 full cans/)
    setClock(now)
    expect(farm().st.well).toBe(farm().cap() * 2)
  })

  it('gives a tap to the front-most thing that wants it, and to nobody while locked', () => {
    open(played())
    const back = jest.fn(() => true),
      front = jest.fn((x: number) => x > 5)
    const off = [onTap(10, back), onTap(30, front)]
    expect(tapAt(9, 0)).toBe(true)
    expect(back).not.toHaveBeenCalled()
    tapAt(1, 0)
    expect(back).toHaveBeenCalledTimes(1)
    lock(true)
    expect(tapAt(9, 0)).toBe(false)
    lock(false)
    off.forEach((f) => f())
    say('x')
    expect(clock.value).toBe(0)
  })
})

describe('gifts', () => {
  const G: Gift[] = [
    { id: 'session:x:q1', from: 'session', c: { mixed: 1 } },
    { id: 'goal:x:love', from: 'goal', c: { mixed: 1 } },
    { id: 'session:x:q2', from: 'session', c: { mixed: 2 } },
  ]
  const openWith = (state: Partial<State>) =>
    openFarm({ state, clock: { ...at(NOON), gifts: G }, save: (s) => void saves.push(s) })

  it('land from one place at a time, grouped, each saved once', () => {
    openWith(played({ seeds: { mixed: 4 } }))
    expect(farmNow()).toMatchObject({ mixed: 8, farm: { ch: 1 } })
    expect(landGifts()).toEqual([{ k: 'mixed', n: 3 }])
    expect(ui().line?.text).toBe('From your quests: 3 mixed seeds.')
    expect(landGifts()).toBeNull() // the message is still up
    jest.advanceTimersByTime(5000)
    expect(landGifts()).toEqual([{ k: 'mixed', n: 1 }])
    jest.advanceTimersByTime(5000)
    expect(landGifts()).toBeNull()
    expect(farm().st.seeds.mixed).toBe(8)
    expect(farmNow().mixed).toBe(8)
    expect(saves.flatMap((s) => s.ev.map((e) => e.id))).toEqual([
      'session:x:q1',
      'session:x:q2',
      'goal:x:love',
    ])
  })

  it('every source lands on the farm once and says its name; a later visit has none of them', () => {
    const one = { mixed: 1 }
    const each: [Gift, string][] = [
      [
        { id: 'onboarding-lesson', from: 'lesson', c: one },
        'From your first lesson: 1 mixed seed.',
      ],
      [{ id: 'goal:d:love', from: 'goal', c: one }, 'From your goals: 1 mixed seed.'],
      [{ id: 'session:d:q1', from: 'session', c: one }, 'From your quests: 1 mixed seed.'],
      [{ id: 'crate:d:0', from: 'quest', c: one }, 'From your crates: 1 mixed seed.'],
      [{ id: 'minutes:d:1', from: 'reading', c: one }, 'From your reading: 1 mixed seed.'],
      [
        { id: 'reflection:s:1', from: 'reflection', c: one },
        'From your reflections: 1 mixed seed.',
      ],
      [{ id: 'weekly:w:pray', from: 'weekly', c: { mixed: 5 } }, 'From your week: 5 mixed seeds.'],
    ]
    const gifts = each.map(([g]) => g)
    openFarm({
      state: played({ seeds: {} }),
      clock: { ...at(NOON), gifts },
      save: (s) => void saves.push(s),
    })
    for (const [, line] of each) {
      expect(landGifts()).toHaveLength(1)
      expect(ui().line?.text).toBe(line)
      jest.advanceTimersByTime(5000)
    }
    expect(landGifts()).toBeNull()
    expect(farm().st.seeds).toEqual({ mixed: 11 })
    expect(saves.flatMap((s) => s.ev.map((e) => e.id))).toEqual(gifts.map((g) => g.id))
  })

  it.each([
    ['the guided first days', { g: 98 }, {}],
    ['the story', { intro: 0 }, {}],
    ['a chapter', { pend: 3 }, {}],
    ['a sheet', {}, { sheet: { k: 'bag' } }],
    ['the house', {}, { room: 'house' }],
    ['a milestone', {}, { locked: true }],
    ['a ride', {}, { ride: { to: 'town' } }],
    ['build mode', {}, { build: { mode: 'place', k: null, cat: 0 } }],
  ] as const)('wait for %s, and are not lost', (_, st, screen) => {
    openWith(played(st as Partial<State>))
    setUi(screen as Parameters<typeof setUi>[0])
    expect(giftsReady()).toBe(false)
    expect(landGifts()).toBeNull()
    expect(farm().events).toEqual([])
    expect(farmNow().mixed).toBe(4)
  })

  it('waits for the well to have its say', () => {
    openFarm({ state: played(), clock: { ...at(NOON), goals: 1, gifts: G } })
    expect(ui().line?.text).toMatch(/well rose/)
    expect(giftsReady()).toBe(false)
    jest.advanceTimersByTime(5000)
    expect(giftsReady()).toBe(true)
  })

  it('leaves a gift it does not know for a newer app', () => {
    const odd = { id: 'season:x:1', from: 'season', c: { snowman: 1 } as never }
    openFarm({ state: played(), clock: { ...at(NOON), gifts: [odd] } })
    expect(giftsReady()).toBe(false)
  })

  it('knows no gifts from a server that has none', () => {
    open(played())
    expect(giftsReady()).toBe(false)
  })
})

describe('the closet', () => {
  it('opens over the house, once, and leaves the player in it', () => {
    open(played())
    expect(openCloset()).toBe(true)
    expect(openCloset()).toBe(true) // a second tap
    expect(ui()).toMatchObject({ room: 'house', sheet: { k: 'closet' }, bar: false })
    close('sheet')
    expect(ui()).toMatchObject({ room: 'house', sheet: null })
    close('room')
    expect(ui()).toMatchObject({ room: null, bar: true })
  })

  it('leaves the guide where it was, once the house stands', () => {
    open(played({ g: 5, wellok: 0 }))
    const st = JSON.stringify(farm().st)
    expect(openCloset()).toBe(true)
    close('sheet')
    close('room')
    expect(JSON.stringify(farm().st)).toBe(st)
    expect(ui()).toMatchObject({ scene: null, locked: false, bar: true })
  })

  it('opens for a player who is in the house already', () => {
    open(played())
    setUi({ room: 'house' })
    expect(openCloset()).toBe(true)
  })

  it.each([
    ['a ruin', { barn: 0 }, {}],
    ['the town', { place: 'town' }, {}],
    ['the story of a new player', { intro: 0 }, {}],
    ['a chapter', { pend: 3 }, {}],
    ['a night', {}, { scene: { k: 'night' } }],
    ['a milestone', {}, { locked: true }],
    ['a ride', {}, { ride: { to: 'town' } }],
    ['build mode', {}, { build: { mode: 'place', k: null, cat: 0 } }],
    ['another sheet', {}, { sheet: { k: 'bag' } }],
    ['the coop', {}, { room: 'coop' }],
  ] as const)('leaves %s exactly as it is', (_, farm9, screen) => {
    open(played(farm9 as Partial<State>))
    setUi(screen as Parameters<typeof setUi>[0])
    const [before, st] = [ui(), JSON.stringify(farm().st)]
    expect(openCloset()).toBe(false)
    expect(ui()).toBe(before)
    expect(JSON.stringify(farm().st)).toBe(st)
  })

  it('stays open when the same farm comes back from another phone, and only then', () => {
    const next = { state: played({ coins: 5 }), clock: at(NOON) }
    open(played())
    openCloset()
    openFarm({ ...next, again: true })
    expect(farm().st.coins).toBe(5)
    expect(ui()).toMatchObject({ room: 'house', sheet: { k: 'closet' } })
    openFarm({ ...next, state: played({ place: 'town' }), again: true })
    expect(ui()).toMatchObject({ room: null, sheet: null, place: 'town' })
    open(played())
    openCloset()
    openFarm(next) // another player
    expect(ui()).toMatchObject({ room: null, sheet: null })
  })
})

describe('the way to the closet', () => {
  const OPEN = { room: 'house', sheet: { k: 'closet' }, way: null, locked: false, ride: null }
  const HOME = WAY_MS.farm + WAY_MS.room + WAY_MS.wardrobe
  const town = { place: 'town' as const }

  it('goes to the house, into the room and to the wardrobe, once, in about 2 seconds', () => {
    open(played())
    visitCloset()
    visitCloset() // a second tap
    expect(ui()).toMatchObject({ way: 'farm', locked: true, bar: false, room: null, sheet: null })
    expect(tapAt(0, 0)).toBe(false)
    jest.advanceTimersByTime(WAY_MS.farm)
    expect(ui()).toMatchObject({ way: 'room', room: 'house', sheet: null })
    jest.advanceTimersByTime(WAY_MS.room)
    expect(ui()).toMatchObject({ way: 'wardrobe', room: 'house', sheet: null })
    jest.advanceTimersByTime(WAY_MS.wardrobe)
    expect(ui()).toMatchObject(OPEN)
    expect(HOME).toBeLessThan(2000)
    close('sheet')
    close('room')
    jest.advanceTimersByTime(WAY_LIMIT_MS)
    expect(ui()).toMatchObject({ room: null, sheet: null, locked: false, bar: true })
  })

  it('rides home from town first', () => {
    open(played(town))
    visitCloset()
    expect(ui()).toMatchObject({ way: 'ride', ride: { to: 'farm', ms: 1200 } })
    jest.advanceTimersByTime(1200)
    arrive('farm') // the cart says so
    expect(ui()).toMatchObject({ place: 'farm', way: 'farm', ride: null })
    jest.advanceTimersByTime(HOME)
    expect(ui()).toMatchObject(OPEN)
  })

  it('still opens the closet when a slow phone brings the cart home late', () => {
    open(played(town))
    visitCloset()
    jest.advanceTimersByTime(WAY_LIMIT_MS - 500)
    arrive('farm')
    jest.advanceTimersByTime(HOME)
    expect(ui()).toMatchObject(OPEN)
  })

  it('takes only the last steps for a player who is in the house, and none at an open closet', () => {
    open(played())
    setUi({ room: 'house' })
    visitCloset()
    expect(ui().way).toBe('wardrobe')
    jest.advanceTimersByTime(WAY_MS.wardrobe)
    expect(ui()).toMatchObject(OPEN)
    visitCloset()
    expect(ui()).toMatchObject(OPEN)
  })

  it.each([
    ['the farm', {}],
    ['town', town],
  ])('with reduced motion goes from %s straight to the room', (_, more) => {
    open(played(more))
    visitCloset(true)
    expect(ui()).toMatchObject({ place: 'farm', way: 'room', room: 'house', ride: null })
    jest.advanceTimersByTime(WAY_MS.room)
    expect(ui()).toMatchObject(OPEN)
  })

  it.each([
    ['a chapter', { pend: 3 }, 'chapter'],
    ['a night', { fd: TODAY - 1 }, 'night'],
    ['a night, in town,', { fd: TODAY - 1, ...town }, 'night'],
  ])('lets %s that waits play first', (_, more, k) => {
    open(played(more))
    visitCloset()
    jest.advanceTimersByTime(WAY_LIMIT_MS) // however long it takes
    expect(ui()).toMatchObject({ scene: { k }, way: null, room: null })
    if (k === 'chapter') farm().st.pend = 0
    else run((f) => f.turn())
    for (let i = 0; i < 5 && ui().scene; i++) {
      farm().st.report = null
      endScene()
    }
    expect(ui()).toMatchObject({ scene: null, way: 'farm' })
    jest.advanceTimersByTime(HOME)
    expect(ui()).toMatchObject(OPEN)
  })

  it('waits for a milestone, and closes the bag or the coop', () => {
    open(played())
    lock(true)
    visitCloset()
    expect(ui().way).toBeNull()
    lock(false)
    expect(ui().way).toBe('farm')
    for (const left of [{ sheet: { k: 'bag' } }, { room: 'coop' }] as const) {
      open(played())
      setUi(left)
      visitCloset()
      expect(ui()).toMatchObject({ way: 'farm', sheet: null, room: null })
    }
  })

  it.each([
    ['a ruin', { barn: 0 }, {}],
    ['a new player', { intro: 0 }, {}],
    ['someone building', {}, { build: { mode: 'place', k: null, cat: 0 } }],
  ] as const)('is not there for %s', (_, state, screen) => {
    open(played(state as Partial<State>))
    setUi(screen as Parameters<typeof setUi>[0])
    const before = ui()
    expect(hasCloset()).toBe(false)
    visitCloset()
    expect(ui()).toBe(before)
  })

  it('ends by itself when the cart never arrives, with nothing left behind', () => {
    open(played(town))
    visitCloset()
    jest.advanceTimersByTime(WAY_LIMIT_MS)
    expect(ui()).toMatchObject({ way: null, locked: false, ride: null, place: 'farm', bar: true })
    jest.advanceTimersByTime(HOME)
    expect(ui()).toMatchObject({ room: null, sheet: null })
  })

  it.each([
    ['on the farm', 0, null],
    ['in the room', WAY_MS.farm, 'house'],
    ['at the wardrobe', WAY_MS.farm + WAY_MS.room, 'house'],
  ])('can be stopped %s, and goes no further', (_, ms, room) => {
    open(played())
    visitCloset()
    jest.advanceTimersByTime(ms)
    stopCloset()
    jest.advanceTimersByTime(WAY_LIMIT_MS)
    expect(ui()).toMatchObject({ way: null, locked: false, room, sheet: null })
  })

  it('is forgotten when it is stopped before a story has ended', () => {
    open(played({ pend: 3 }))
    visitCloset()
    stopCloset()
    farm().st.pend = 0
    endScene()
    expect(ui()).toMatchObject({ way: null, room: null })
  })

  it('lets a chapter play first for a player who is in the house, too', () => {
    open(played())
    setUi({ room: 'house' })
    farm().st.pend = 3
    visitCloset()
    expect(ui()).toMatchObject({ scene: { k: 'chapter', n: 3 }, way: null, room: null })
    farm().st.pend = 0
    endScene()
    jest.advanceTimersByTime(HOME)
    expect(ui()).toMatchObject(OPEN)
  })

  it('starts again when the farm that comes back is in town', () => {
    open(played())
    visitCloset()
    jest.advanceTimersByTime(WAY_MS.farm) // in the room
    openFarm({ state: played(town), clock: at(NOON), again: true })
    expect(ui()).toMatchObject({ way: 'ride', ride: { to: 'farm' } })
    arrive('farm')
    jest.advanceTimersByTime(HOME)
    expect(ui()).toMatchObject(OPEN)
  })

  it.each([0, WAY_MS.farm, WAY_MS.farm + WAY_MS.room])(
    'arrives when the same farm comes back from the server after %d ms',
    (ms) => {
      open(played())
      visitCloset()
      jest.advanceTimersByTime(ms)
      openFarm({ state: played({ coins: 5 }), clock: at(NOON), again: true })
      jest.advanceTimersByTime(HOME)
      expect(ui()).toMatchObject(OPEN)
      openFarm({ state: played(), clock: at(NOON) }) // another player
      jest.advanceTimersByTime(HOME)
      expect(ui()).toMatchObject({ way: null, room: null, sheet: null })
    },
  )
})

describe('Tabitha', () => {
  const NONE = { have: ['wool:cream'], free: true }
  const openWith = (
    state: Partial<State>,
    clothes: Clock['clothes'] = NONE,
    time = NOON,
    again = false,
  ) => openFarm({ state, clock: { ...at(time), clothes }, again })

  it('is mentioned once by Barnaby after the guide, while her gift waits', () => {
    openWith(played({ g: 13 }))
    expect(giftWaits()).toBe(false)
    openWith(played())
    expect(giftWaits()).toBe(true)
    tellOfGift()
    expect(ui().line?.text).toMatch(/^Barnaby: “Tabitha .* She has a gift waiting for you\.”$/)
    jest.advanceTimersByTime(6000)
    expect(giftWaits()).toBe(false)
    openWith({ ...farm().st }) // the next visit, or another phone
    expect(giftWaits()).toBe(false)
  })

  it.each([
    ['it is taken', { have: ['hat:beanie'], free: false }, {}],
    ['there is no shop', undefined, {}],
    ['a sheet is open', NONE, { sheet: { k: 'bag' } }],
    ['the cart is moving', NONE, { ride: { to: 'town' } }],
  ] as const)('is not mentioned while %s', (_, clothes, screen) => {
    openFarm({ state: played(), clock: { ...at(NOON), clothes: clothes as Clock['clothes'] } })
    setUi(screen as Parameters<typeof setUi>[0])
    tellOfGift()
    expect(ui().line).toBeNull()
    expect(farm().st.cnt.tabitha).toBeUndefined()
  })

  it('can be visited from the closet only when the cart goes and her door is open', () => {
    const from = (state: Partial<State>, clothes?: Clock['clothes'], time?: string) => {
      openWith(played(state), clothes, time)
      openCloset()
      return canRide()
    }
    expect(from({})).toBe(true)
    expect(from({ g: 12 })).toBe(true)
    expect(from({ g: 11 })).toBe(false) // the road is quiet
    expect(from({ place: 'town' })).toBe(false)
    expect(from({}, NONE, '2026-12-23T23:00:00Z')).toBe(false)
    open(played())
    openCloset()
    expect(canRide()).toBe(false) // no shop
  })

  it('still has what did not go through, and says so', () => {
    openWith(played(), { have: ['wool:cream', 'hat:beanie'], free: false, due: ['hat:beanie'] })
    openWith(played(), NONE, NOON, true)
    expect(ui().line?.text).toBe('That did not go through. Tabitha still has it.')
    expect(farm().clothes).toEqual(NONE)
    openWith(played(), NONE, NOON, true)
    expect(ui().line).toBeNull()
  })
})

describe('the stage', () => {
  it.each([
    // the design's own numbers (styles.js phoneCss) for a current iPhone, an SE and a small Android
    [
      { width: 402, height: 874 },
      { top: 62, bottom: 34 },
      { short: false, top: 36.1, min: -20, max: -20 },
    ],
    [
      { width: 375, height: 667 },
      { top: 20, bottom: 0 },
      { short: true, top: 5.9, min: 0, max: 90.2 },
    ],
    [
      { width: 360, height: 740 },
      { top: 24, bottom: 0 },
      { short: false, top: 9.9, min: 0, max: 7.4 },
    ],
  ])('fits %j', (size, insets, want) => {
    const s = stageOf(size, insets)
    expect(s.width).toBe(299)
    expect(s.u).toBeCloseTo(size.width / 299)
    expect(s.short).toBe(want.short)
    expect(s.top).toBeCloseTo(want.top, 0)
    expect(s.pan.min).toBeCloseTo(want.min, 0)
    expect(s.pan.max).toBeCloseTo(want.max, 0)
  })

  it('starts each place where the design does', () => {
    expect(camRange('farm')).toEqual([472, 2001])
    expect(camStart('farm')).toBe(1975)
    expect(camRange('town')).toEqual([0, 184])
  })
})

describe('what the player last saw', () => {
  type Saved = Partial<State> & { saw?: number }
  const last = () => JSON.parse(kept.at(-1)!) as Saved
  beforeEach(() => void (kept.length = 0))
  const hoursOf = (iso: string) => Date.parse(iso) / 3600e3
  const NINE = '2026-12-23T21:00:00Z'

  it('stays on the phone on leaving, and goes up with the next save', () => {
    open(played(), NINE)
    leave()
    expect(saves).toHaveLength(0)
    expect(last().saw).toBeCloseTo(hoursOf(NINE), 2)
    run((f) => void f.st.coins++)
    flush()
    expect((JSON.parse(saves[0]!.state) as Saved).saw).toBeCloseTo(hoursOf(NINE), 2)
  })

  it('is not kept for a farm whose story has not been heard', () => {
    open(null)
    leave()
    expect(kept).toHaveLength(0)
  })

  it('is where the next night begins, and the sky waits there', () => {
    const saw = hoursOf(NINE)
    open({ ...played(), saw } as Saved, '2026-12-24T21:00:00Z')
    expect(ui().scene).toEqual({ k: 'night' })
    expect(light.value).toBeCloseTo(21, 3)
    expect(sweep()).toMatchObject({ from: saw, dawn: hoursOf('2026-12-24T06:00:00Z') })
    expect(sweep().to - saw).toBeCloseTo(24, 2)
    tick()
    lookOut()
    expect(light.value).toBeCloseTo(21, 3) // the night alone moves it
    leave()
    expect(last().saw).toBe(saw) // left halfway: the same night again
    run((f) => f.turn())
    endScene()
    expect(light.value).toBeCloseTo(21, 2)
    leave()
    expect(last().saw! - saw).toBeCloseTo(24, 2)
  })

  it('waits behind a chapter that comes first', () => {
    open({ ...played({ pend: 3 }), saw: hoursOf(NINE) } as Saved, '2026-12-24T11:00:00Z')
    expect(ui().scene).toEqual({ k: 'chapter', n: 3 })
    tick()
    expect(light.value).toBeCloseTo(21, 3)
    run((f) => f.closeChapter())
    endScene()
    expect(ui().scene).toEqual({ k: 'night' })
    expect(sweep().from).toBe(hoursOf(NINE))
  })

  it('is an evening for a farm saved before this was, and at most a week away', () => {
    open(played({}, 1))
    expect(sweep().dawn - sweep().from).toBeCloseTo(9.7, 3)
    const saw = hoursOf(NINE) - 24 * 30
    open({ ...played({}, 30), saw } as Saved)
    expect(sweep().from % 24).toBeCloseTo(21, 3)
    expect(sweep().to - sweep().from).toBeLessThanOrEqual(168)
    expect(sweep().to - sweep().from).toBeGreaterThan(144)
  })
})

describe('a test farm', () => {
  it('plays on a copy and puts the real farm back untouched', () => {
    open(played({ coins: 70, box: { wheat: 3 } }))
    run((f) => void (f.st.coins = 71))
    const before = JSON.stringify(farm().st)
    kept.length = 0
    testFarm(time() + 24 * 3)
    expect(saves).toHaveLength(1) // what was played before is safe
    expect(ui()).toMatchObject({ scene: { k: 'night' }, test: 1 })
    run((f) => f.turn())
    endScene()
    run((f) => f.collect())
    leave()
    jest.advanceTimersByTime(5000)
    expect(farm().st.fd).toBe(TODAY + 3)
    expect(saves).toHaveLength(1)
    expect(kept).toHaveLength(0)
    endTest()
    expect(JSON.stringify({ ...farm().st, saw: 0 })).toBe(
      JSON.stringify({ ...JSON.parse(before), saw: 0 }),
    )
    expect(hour()).toBeCloseTo(12, 1)
    expect(ui()).toMatchObject({ scene: null, test: 0 })
    run((f) => void (f.st.coins = 72))
    flush()
    expect(saves).toHaveLength(2) // and is saved again
  })

  it('keeps the server’s word for the real farm', () => {
    open(played())
    testFarm(time() + 5)
    setClock({ ...at(NOON), goals: 2 })
    expect(hour()).toBeCloseTo(17, 1)
    open(played({ coins: 900 }))
    expect(farm().st.coins).toBe(20)
    endTest()
    expect(farm().st.coins).toBe(900)
  })

  it('never opens the closet, which saves the real look', () => {
    open(played())
    testFarm(time())
    setUi({ sheet: { k: 'closet' } })
    expect(ui().sheet).toBeNull()
    endTest()
    setUi({ sheet: { k: 'closet' } })
    expect(ui().sheet).toEqual({ k: 'closet' })
  })
})

describe('scenes for checking', () => {
  const names = Object.keys(SCENES)
  it('has all 40, the closet, the gifts, a season’s pieces, three of the clothes shop and a night', () =>
    expect(names).toHaveLength(47))

  it.each(names)('%s opens', (name) => {
    expect(openScene(name)).toBe(true)
    jest.advanceTimersByTime(5000)
    expect(saves).toHaveLength(0) // nothing is ever kept
  })

  it('opens what each one is about', () => {
    openScene('seed-detail')
    expect(ui()).toMatchObject({
      place: 'town',
      sheet: { k: 'shop', shop: 'barn', seed: 'carrot' },
    })
    expect(camera.x.value).toBe(60)
    openScene('good-morning')
    expect(ui().scene).toEqual({ k: 'morning' })
    openScene('season-card')
    expect(ui().scene).toEqual({ k: 'season' })
    openScene('place-coop')
    expect(ui().build).toMatchObject({ mode: 'coop' })
    openScene('closet')
    expect(ui()).toMatchObject({ room: 'house', sheet: { k: 'closet' } })
    openScene('farm-late')
    expect(ui()).toMatchObject({ phase: 'late', shut: true })
    expect(openScene('nope')).toBe(false)
  })
})
