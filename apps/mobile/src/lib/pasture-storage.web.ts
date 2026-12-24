/** Web copy of pasture-storage.ts: the browser's own storage. */
const key = (userId: string) => `pasture:v1:${userId}`

export const readFarm = (userId: string): string | null => {
  try {
    return globalThis.localStorage?.getItem(key(userId)) ?? null
  } catch {
    return null
  }
}
export const writeFarm = (userId: string, v: string) => {
  try {
    globalThis.localStorage?.setItem(key(userId), v)
  } catch {
    // best effort: the server still has the last sent save
  }
}
