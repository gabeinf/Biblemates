/**
 * One coin movement. The server prices it again (SQL pasture_commit). `d` is the farm day; `c` is always positive, or 0 for a
 * gift (`id`) with no coins in it and for the one thing to wear (`k`: "hat:beanie") that Tabitha gives away.
 */
export type PastureEvent = {
  t:
    | 'seed'
    | 'tool'
    | 'piece'
    | 'bread'
    | 'mat'
    | 'hen'
    | 'coop'
    | 'order'
    | 'sale'
    | 'freeze'
    | 'gift'
    | 'wear'
  d: number
  c: number
  k?: string
  n?: number
  i?: number
  id?: string
  box?: Record<string, number>
}
/** What the player owns of Tabitha's shop, as "hat:beanie", the first wool color before other wool. `free`: her gift still waits. */
export type Clothes = {
  have: string[]
  free: boolean
  /** Of `have`: bought on this phone, and not confirmed by the server yet. */
  due?: string[]
}
export type PastureSave = { state: string; ev: PastureEvent[] }
