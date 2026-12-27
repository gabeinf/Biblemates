// The look on its way to the server: clothes come first, or the server would take off what it has not heard was bought.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import { bindClothes, noteClothes, owns } from '../lib/closet'
import { bindLook, getMyLook, isLookDirty, markLookSynced, setMyLook } from '../lib/look-store'
import { DEFAULT_LOOK, type SheepLook } from '../lib/sheepLook'
import { fetchMyClothes } from '../services/sheep-look'
import { useLookSync } from './use-my-look'

type Answer = { data?: unknown; error?: { code?: string; message: string } | null }
let mockTables: Record<string, Answer>
const mockSaved = jest.fn<(look: SheepLook) => void>()
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        maybeSingle: () => q,
        update: (p: { sheep_look: SheepLook }) => (mockSaved(p.sheep_look), q),
        then: (ok: (a: Answer) => unknown) =>
          Promise.resolve({ data: null, error: null, ...mockTables[table] }).then(ok),
      }
      return q
    },
  },
}))

const rows = (...k: string[]) => ({
  data: k.map((x) => {
    const [kind, id, source = 'shop'] = x.split(':')
    return { kind, id, source }
  }),
})
const sync = async () => {
  await renderHook(() => useLookSync('u1'))
  await act(async () => undefined)
}

beforeEach(() => {
  mockSaved.mockClear()
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  mockTables = { sheep_clothes: rows('hat:beanie:gift', 'wool:butter:first') }
  bindLook(null)
  bindClothes(null)
  bindLook('u1')
  bindClothes('u1')
  setMyLook(DEFAULT_LOOK)
  markLookSynced(getMyLook())
})

describe('the clothes of a player', () => {
  it('are read with the first color first, and say whether the gift waits', async () => {
    expect(await fetchMyClothes()).toEqual({ have: ['wool:butter', 'hat:beanie'], free: false })
    mockTables.sheep_clothes = rows('wool:butter:first')
    expect(await fetchMyClothes()).toEqual({ have: ['wool:butter'], free: true })
  })

  it.each(['PGRST205', '42P01', 'PGRST202', 'PGRST204', '42703', '42883'])(
    'are the maker’s while the migration is missing, and what is worn stays on (%s)',
    async (code) => {
      setMyLook({ ...DEFAULT_LOOK, hat: 'crown' })
      mockTables.sheep_clothes = { error: { code, message: 'Could not find the table' } }
      await sync()
      expect([owns('hat', 'halo'), owns('wool', 'mint')]).toEqual([false, true])
      expect(getMyLook().hat).toBe('crown')
      expect(isLookDirty()).toBe(false) // saved, as before
    },
  )

  it('stay as this device knows them while the server cannot be reached', async () => {
    noteClothes({ have: ['wool:cream', 'neck:bow'], free: false })
    mockTables.sheep_clothes = { error: { message: 'Network request failed' } }
    await sync()
    expect([owns('neck', 'bow'), owns('hat', 'crown')]).toEqual([true, false])
  })

  it('take off what was free before the shop opened', async () => {
    setMyLook({ ...DEFAULT_LOOK, wool: 'butter', hat: 'crown' })
    markLookSynced(getMyLook())
    await sync()
    expect(getMyLook()).toMatchObject({ wool: 'butter', hat: 'none' })
  })
})

describe('a look with something new on', () => {
  it('waits for the farm to be saved, then goes', async () => {
    noteClothes({ have: ['wool:cream', 'neck:bow'], free: false, due: ['neck:bow'] })
    mockTables.sheep_clothes = rows('wool:cream:first')
    setMyLook({ ...DEFAULT_LOOK, neck: 'bow' })
    await sync()
    expect(mockSaved).not.toHaveBeenCalled()
    expect(isLookDirty()).toBe(true)
    await act(async () => noteClothes({ have: ['wool:cream', 'neck:bow'], free: false, due: [] }))
    expect(mockSaved).toHaveBeenCalledTimes(1)
    expect(mockSaved.mock.calls[0]![0].neck).toBe('bow')
    expect(isLookDirty()).toBe(false)
  })
})

describe('logging in with a sheep from onboarding on the device', () => {
  it('never pushes it, also when the sync runs before the root layout has bound the account', async () => {
    bindLook(null)
    setMyLook({ ...DEFAULT_LOOK, name: 'Draft' })
    await sync()
    expect(mockSaved).not.toHaveBeenCalled()
    expect(getMyLook().name).not.toBe('Draft')
  })
})
