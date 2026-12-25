/**
 * One coin movement. The server prices it again (SQL pasture_commit). `d` is the farm day; `c` is always positive, or 0 for a
 * gift (`id`) with no coins in it.
 */
export type PastureEvent = {
  t: 'seed' | 'tool' | 'piece' | 'bread' | 'mat' | 'hen' | 'coop' | 'order' | 'sale' | 'freeze' | 'gift'
  d: number
  c: number
  k?: string
  n?: number
  i?: number
  id?: string
  box?: Record<string, number>
}
export type PastureSave = { state: string; ev: PastureEvent[] }
