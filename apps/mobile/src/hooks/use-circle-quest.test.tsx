import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { renderHook } from '@testing-library/react-native'

jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
let mockPath = '/today'
jest.mock('expo-router', () => ({ usePathname: () => mockPath }))
type Request = { user_id: string; body: string; answered_at: null; created_at: string }
let mockCircle: { id: string } | null | undefined
let mockMembers: { user_id: string; profile: { display_name: string } }[] | undefined
let mockPrayers: Request[] | undefined
const mockEvery = jest.fn()
const mockRefetch = jest.fn()
jest.mock('./queries', () => ({
  useMyCircle: () => ({ data: mockCircle }),
  useMembers: () => ({ data: mockMembers }),
  usePrayerRequests: (_id: string, every: number | false) => {
    mockEvery(every)
    return { data: mockPrayers, refetch: mockRefetch }
  },
}))

import { bindQuestStore, getQuestState } from '../lib/quest-store'
import { useCircleQuest } from './use-circle-quest'

const me = { user_id: 'me', profile: { display_name: 'Ruth' } }
const rachel = { user_id: 'r', profile: { display_name: 'Rachel Stone' } }
const ask = (user_id: string, body: string): Request => ({
  user_id,
  body,
  answered_at: null,
  created_at: '2026-12-26',
})
const quest = () => {
  const { team, circle } = getQuestState()
  return { team, circle: circle && `${circle.who}: ${circle.line}` }
}

beforeEach(() => {
  jest.clearAllMocks()
  mockPath = '/today'
  mockCircle = { id: 'c1' }
  mockMembers = [me, rachel]
  mockPrayers = [ask('r', 'An exam on Friday')]
  bindQuestStore(null)
  bindQuestStore('me')
})

describe('useCircleQuest', () => {
  it('follows the open requests of the others, and keeps the last answer while asking', async () => {
    const h = await renderHook(() => useCircleQuest('me'))
    expect(quest()).toEqual({ team: true, circle: 'Rachel: An exam on Friday' })
    mockPrayers = undefined
    await h.rerender({})
    expect(quest().circle).toBe('Rachel: An exam on Friday')
    mockPrayers = [ask('me', 'Mine')] // hers was answered or removed
    await h.rerender({})
    expect(quest()).toEqual({ team: true, circle: null })
  })

  it('knows a circle of one, and none at all', async () => {
    mockMembers = [me]
    const h = await renderHook(() => useCircleQuest('me'))
    expect(quest()).toEqual({ team: false, circle: null })
    mockMembers = [me, rachel]
    await h.rerender({})
    expect(quest().team).toBe(true)
    mockCircle = undefined // not known: nothing changes
    await h.rerender({})
    expect(quest().team).toBe(true)
    mockCircle = null
    await h.rerender({})
    expect(quest()).toEqual({ team: false, circle: null })
  })

  it('looks again at once and every half minute, only while Quests is open', async () => {
    const h = await renderHook(() => useCircleQuest('me'))
    expect(mockEvery).toHaveBeenLastCalledWith(false)
    expect(mockRefetch).not.toHaveBeenCalled()
    mockPath = '/quests'
    await h.rerender({})
    expect(mockEvery).toHaveBeenLastCalledWith(30_000)
    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })
})
