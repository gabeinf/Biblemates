import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import type { Entry } from '../lib/journal'
import { bindJournalStore, forgetJournal, getJournal, saveEntry } from '../lib/journal-store'
import { useJournalSync } from './use-journal-sync'

let mockOffline = false
let mockRows: Entry[] = []
const mockSend = jest.fn()
jest.mock('../services/journal', () => ({
  isRefusedEntry: (e: { code?: string }) => e.code === '23514',
  sendEntry: async (_user: string, e: Entry) => {
    if (mockOffline) throw new Error('Network request failed')
    if (e.body === 'refused') throw Object.assign(new Error('no'), { code: '23514' })
    mockSend(e.id)
  },
  fetchEntries: async () => {
    if (mockOffline) throw new Error('Network request failed')
    return mockRows
  },
}))

const write = (id: string, body = 'words') =>
  saveEntry({
    id,
    day: '2027-01-01',
    kind: 'journal',
    question: '',
    body,
    ref: null,
    createdAt: 1,
  })

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  mockOffline = false
  mockRows = []
  bindJournalStore('u1')
  forgetJournal()
})

describe('useJournalSync', () => {
  it('keeps what was written offline and sends it later', async () => {
    mockOffline = true
    write('a')
    await renderHook(() => useJournalSync('u1'))
    expect(getJournal().unsent).toEqual(['a'])
    mockOffline = false
    await act(() => jest.advanceTimersByTimeAsync(30_000))
    expect(mockSend).toHaveBeenCalledWith('a')
    expect(getJournal().unsent).toEqual([])
  })

  it('a refused entry stays on the phone and does not hold up the next', async () => {
    write('bad', 'refused')
    write('good')
    await renderHook(() => useJournalSync('u1'))
    expect(mockSend.mock.calls).toEqual([['good']])
    expect(getJournal().unsent).toEqual(['bad'])
    expect(getJournal().entries.bad.body).toBe('refused')
  })

  it('brings what another phone wrote', async () => {
    mockRows = [
      {
        id: 'z',
        day: '2027-01-01',
        kind: 'prayer',
        question: '',
        body: 'From the other phone.',
        ref: null,
        createdAt: 1,
        editedAt: 2,
      },
    ]
    await renderHook(() => useJournalSync('u1'))
    expect(getJournal().entries.z.body).toBe('From the other phone.')
  })
})
