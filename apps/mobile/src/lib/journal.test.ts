import { describe, expect, it } from '@jest/globals'
import {
  emptyJournal,
  liveEntries,
  mergeEntries,
  monthAgo,
  parseJournal,
  putEntry,
  removeEntry,
  settleEntry,
} from './journal'

const now = new Date(2027, 2, 31, 12)
const entry = (id: string, body: string, day = '2027-03-31') => ({
  id,
  day,
  kind: 'journal' as const,
  question: '',
  body,
  ref: null,
  createdAt: 1000,
})

describe('two phones', () => {
  it('the newest edit wins, whichever arrives first', () => {
    const a = putEntry(emptyJournal(), entry('e', 'one'), 1000)
    const b = putEntry(a, entry('e', 'two'), 2000)
    expect(mergeEntries(b, [a.entries.e]).entries.e.body).toBe('two')
    const newer = mergeEntries(a, [b.entries.e])
    expect(newer.entries.e.body).toBe('two')
    expect(newer.unsent).toEqual([]) // the server already has something newer than what waited
  })

  it('a delete travels as an emptied entry, and an edit always moves time forward', () => {
    const a = putEntry(emptyJournal(), entry('e', 'one'), 5000)
    const gone = removeEntry(a, 'e', 100) // a clock set back
    expect(gone.entries.e).toMatchObject({ deleted: true, body: '', editedAt: 5001 })
    expect(liveEntries(mergeEntries(a, [gone.entries.e]))).toEqual([])
  })
})

it('an entry edited while it was being sent is sent again', () => {
  const a = putEntry(emptyJournal(), entry('e', 'one'), 1000)
  const b = putEntry(a, entry('e', 'two'), 2000)
  expect(settleEntry(b, a.entries.e).unsent).toEqual(['e'])
  expect(settleEntry(b, b.entries.e).unsent).toEqual([])
})

it('a month ago is the same date, or the last day of a shorter month', () => {
  const j = putEntry(emptyJournal(), entry('f', 'then', '2027-02-28'), 1)
  expect(monthAgo(liveEntries(j), now)?.id).toBe('f')
  expect(monthAgo(liveEntries(j), new Date(2027, 3, 1))).toBeUndefined()
})

it('reads back what it saved, drops yesterday’s drafts and survives junk', () => {
  const j = {
    ...putEntry(emptyJournal(), entry('e', 'one'), 1),
    drafts: {
      '2027-03-31:q3:0:0': { id: 'd', text: 'kept' },
      '2027-03-30:q3:0:0': { id: 'o', text: 'old' },
      new: { id: 'n', text: 'unfinished' },
      'edit:e': { id: 'e', text: 'rewriting' },
    },
  }
  const back = parseJournal(JSON.stringify(j), now)
  expect(back.entries).toEqual(j.entries)
  expect(Object.keys(back.drafts)).toEqual(['2027-03-31:q3:0:0', 'new', 'edit:e'])
  expect(parseJournal('{', now)).toEqual(emptyJournal())
})
