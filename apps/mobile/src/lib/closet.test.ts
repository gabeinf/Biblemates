// Whose clothes they are: the copy on this device, what the server says, and what is still on its way there.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { PA } from '@biblemates/pasture/prices'
import { GLASSES, HATS, NECKS, WOOLS } from './sheepLook'

const mockStore = new Map<string, string>()
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockStore.get(k) ?? null,
  setItem: (k: string, v: string) => void mockStore.set(k, v),
}))

type Closet = typeof import('./closet')
type Looks = typeof import('./look-store')
let c: Closet
let l: Looks
const start = () => {
  jest.resetModules()
  c = jest.requireActual<Closet>('./closet')
  l = jest.requireActual<Looks>('./look-store')
}
const wear = (more: object) => l.setMyLook({ ...l.getMyLook(), ...more })
const HAVE = { have: ['wool:butter', 'hat:beanie'], free: false }

beforeEach(() => {
  mockStore.clear()
  start()
  l.bindLook('u1')
  c.bindClothes('u1')
})

describe('what is owned', () => {
  it('is everything while the server has no clothes shop', () => {
    c.noteClothes(null)
    expect(c.getClothes()).toBeNull()
    expect([c.owns('hat', 'crown'), c.owns('hat', 'halo'), c.owns('wool', 'choc')]).toEqual([
      true,
      true,
      true,
    ])
  })

  it('is never what only a season gives, also where everything else is free', () => {
    c.noteClothes(null)
    expect([c.owns('hat', 'star'), c.owns('neck', 'wreath')]).toEqual([false, false])
    expect([c.inCloset('hat', 'star'), c.inCloset('hat', 'halo')]).toEqual([false, true])
    wear({ neck: 'wreath' })
    expect(c.notOwned(l.getMyLook())).toEqual({ neck: 'none' })
    c.noteClothes(HAVE)
    expect([c.inCloset('hat', 'star'), c.owns('hat', 'star')]).toEqual([true, false])
  })

  it('grows by what a season’s road gave, once, and it stays on', () => {
    c.addClothes('neck:wreath')
    expect(c.getClothes()).toBeNull() // no closet to put it in
    c.noteClothes(HAVE)
    c.addClothes('neck:wreath')
    c.addClothes('neck:wreath')
    expect(c.getClothes()!.have).toEqual([...HAVE.have, 'neck:wreath'])
    wear({ neck: 'wreath' })
    c.noteClothes(HAVE) // an answer from before
    expect(l.getMyLook().neck).toBe('wreath')
  })

  it('is what the server says, and always the name, face, cheeks and backdrop', () => {
    c.noteClothes(HAVE)
    expect(c.owns('hat', 'beanie')).toBe(true)
    expect(c.owns('hat', 'crown')).toBe(false)
    expect(c.owns('glasses', 'beanie')).toBe(false)
    expect(c.owns('wool', 'butter')).toBe(true)
    expect(c.owns('wool', 'cream')).toBe(false)
    for (const [kind, id] of [
      ['skin', 'snow'],
      ['blush', 'coral'],
      ['ring', 'iris'],
      ['hat', 'none'],
      ['neck', 'none'],
    ] as const)
      expect(c.owns(kind, id)).toBe(true)
  })

  it('is the color the sheep has, until the server has written the first one down', () => {
    wear({ wool: 'mint' })
    c.noteClothes({ have: [], free: true })
    expect(l.getMyLook().wool).toBe('mint')
    expect([c.owns('wool', 'mint'), c.owns('wool', 'cream')]).toEqual([true, false])
  })

  it('is there in the first frame after a restart, and gone with the account', () => {
    c.noteClothes(HAVE)
    start()
    expect(c.owns('hat', 'crown')).toBe(false)
    expect(c.owns('hat', 'beanie')).toBe(true)
    c.bindClothes('u1')
    expect(c.getClothes()).not.toBeNull()
    c.bindClothes(null)
    expect(c.getClothes()).toBeNull()
    mockStore.set('sheep-clothes_v1', '{"owner":')
    start()
    expect(c.getClothes()).toBeNull()
  })
})

describe('what is worn', () => {
  it('comes off when it is not owned, and that is no new pick', () => {
    wear({ name: 'Pip', wool: 'char', skin: 'rose', hat: 'crown', glasses: 'sun', ring: 'iris' })
    l.markLookSynced(l.getMyLook())
    c.noteClothes(HAVE)
    expect(l.getMyLook()).toMatchObject({
      name: 'Pip',
      wool: 'butter',
      skin: 'rose',
      hat: 'none',
      glasses: 'none',
      ring: 'iris',
    })
    expect(l.isLookDirty()).toBe(false)
  })

  it('stays on when it is owned', () => {
    wear({ wool: 'butter', hat: 'beanie' })
    const look = l.getMyLook()
    c.noteClothes(HAVE)
    expect(l.getMyLook()).toBe(look)
  })
})

describe('a purchase on its way', () => {
  const due = (k: string) => ({ have: [...HAVE.have, k], free: false, due: [k] })
  it('is owned at once, and its look waits for the server to hear of it', () => {
    c.noteClothes(HAVE)
    c.noteClothes(due('neck:bow'))
    expect(c.owns('neck', 'bow')).toBe(true)
    wear({ neck: 'bow' })
    expect(c.wearsDue(c.getClothes(), l.getMyLook())).toBe(true)
    c.noteClothes({ ...due('neck:bow'), due: [] })
    expect(c.wearsDue(c.getClothes(), l.getMyLook())).toBe(false)
    expect(l.getMyLook().neck).toBe('bow')
  })

  it('is not taken off by an answer that has not heard of it', () => {
    c.noteClothes(due('neck:bow'))
    wear({ neck: 'bow' })
    c.noteClothes(HAVE) // the table, read before the farm was saved
    expect(l.getMyLook().neck).toBe('bow')
    expect(c.wearsDue(c.getClothes(), l.getMyLook())).toBe(true)
  })

  it('goes again, and comes off, when it was refused', () => {
    c.noteClothes(due('neck:bow'))
    wear({ neck: 'bow', hat: 'beanie' })
    c.noteClothes({ ...HAVE, due: [] })
    expect(c.owns('neck', 'bow')).toBe(false)
    expect(l.getMyLook()).toMatchObject({ neck: 'none', hat: 'beanie' })
  })

  it('is no free dye when it was refused while worn, for a player who never saved a look', () => {
    const none = { have: [], free: false }
    c.noteClothes(none)
    c.noteClothes({ have: ['wool:cream', 'wool:butter'], free: false, due: ['wool:butter'] })
    wear({ wool: 'butter' })
    c.noteClothes(none) // the table, which knows nothing yet
    expect(l.getMyLook().wool).toBe('butter')
    expect(c.wearsDue(c.getClothes(), l.getMyLook())).toBe(true)
    c.noteClothes({ ...c.withFirst(none), due: [] })
    expect([c.owns('wool', 'cream'), c.owns('wool', 'butter')]).toEqual([true, false])
    expect(l.getMyLook().wool).toBe('cream')
  })

  it('never costs what was bought on another phone meanwhile', () => {
    c.noteClothes({ ...HAVE, have: [...HAVE.have, 'glasses:round'] })
    c.noteClothes(due('neck:bow')) // from a farm that was read before that
    expect(c.owns('glasses', 'round')).toBe(true)
  })
})

describe('the shop’s list', () => {
  it('has a price for everything there is to wear but the halo and what a season gives', () => {
    const all = [
      ...HATS.map((id) => ['hat', id] as const),
      ...GLASSES.map((id) => ['glasses', id] as const),
      ...NECKS.map((id) => ['neck', id] as const),
      ...WOOLS.map((w) => ['wool', w.id] as const),
    ].filter(([, id]) => id !== 'none')
    expect(all.filter(([k, id]) => !c.priceOf(k, id))).toEqual([
      ['hat', 'halo'],
      ['hat', 'star'],
      ['neck', 'wreath'],
    ])
    expect(Object.keys(PA.E.wear)).toHaveLength(all.length - 3)
    expect(c.priceOf('hat', 'none')).toBeUndefined()
    expect(c.priceOf('ring', 'sun')).toBeUndefined()
  })
  it('names things as Tabitha does', () => {
    expect(c.clothesName('hat', 'crown')).toBe('gold crown')
    expect(c.clothesName('hat', 'beanie')).toBe('beanie')
    expect(c.clothesName('wool', 'lav')).toBe('lilac wool')
    expect(c.clothesName('hat', 'star')).toBe('Bethlehem star band')
  })
})
