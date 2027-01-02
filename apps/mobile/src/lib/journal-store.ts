/** The device's journal: one record per signed-in user, kept on the device so it works offline (rules in journal.ts). */
import {
  emptyJournal,
  mergeEntries,
  parseJournal,
  putEntry,
  removeEntry,
  settleEntry,
  type Entry,
  type Journal,
} from './journal'
import { newPostId } from './circle-wall'
// The farm's store: unlike the secure store it takes a long journal.
import { readLocal, writeLocal } from './pasture-storage'

const storageKey = (userId: string) => `journal:v1:${userId}`

let boundUser: string | null = null
let state: Journal = emptyJournal()
const listeners = new Set<() => void>()

function commit(next: Journal) {
  if (next === state) return
  state = next
  if (boundUser) writeLocal(storageKey(boundUser), JSON.stringify(state))
  listeners.forEach((l) => l())
}

/** Loads (or clears, for null) the signed-in user's journal. Silent; call `notifyJournal()` from an effect after. */
export function bindJournalStore(userId: string | null, now = new Date()) {
  if (userId === boundUser) return
  boundUser = userId
  state = userId ? parseJournal(readLocal(storageKey(userId)), now) : emptyJournal()
}

export const getBoundJournalUser = () => boundUser
export const notifyJournal = () => listeners.forEach((l) => l())
export const getJournal = () => state
export function subscribeJournal(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const newEntryId = newPostId
export const saveEntry = (e: Omit<Entry, 'editedAt'>, now = Date.now()) =>
  commit(putEntry(state, e, now))
export function deleteEntry(id: string, now = Date.now()) {
  dropDraft(`edit:${id}`)
  commit(removeEntry(state, id, now))
}
export const applyServerEntries = (rows: readonly Entry[]) => commit(mergeEntries(state, rows))
export const settleSentEntry = (e: Pick<Entry, 'id' | 'editedAt'>) => commit(settleEntry(state, e))

export const getDraft = (key: string) => state.drafts[key]
export function setDraft(key: string, text: string) {
  const id = state.drafts[key]?.id ?? newEntryId()
  commit({ ...state, drafts: { ...state.drafts, [key]: { id, text } } })
}
export function dropDraft(key: string) {
  if (!state.drafts[key]) return
  const drafts = { ...state.drafts }
  delete drafts[key]
  commit({ ...state, drafts })
}

/** The account is gone: nothing of it stays on the phone. */
export const forgetJournal = () => commit(emptyJournal())
