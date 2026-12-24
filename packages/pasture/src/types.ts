/** One coin movement. The server prices it again (SQL pasture_commit). `d` is the farm day; `c` is always positive. */
export type PastureEvent = {
  t: 'seed' | 'tool' | 'piece' | 'bread' | 'mat' | 'hen' | 'coop' | 'order' | 'sale'
  d: number
  c: number
  k?: string
  n?: number
  i?: number
  box?: Record<string, number>
}
export type PastureSave = { state: string; ev: PastureEvent[] }
