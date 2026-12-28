/** Web copy of pasture-storage.ts: the browser's own storage. */
const key = (userId: string) => `pasture:v1:${userId}`

export const readLocal = (k: string): string | null => {
  try {
    return globalThis.localStorage?.getItem(k) ?? null
  } catch {
    return null
  }
}
/** False when it could not be saved. */
export const writeLocal = (k: string, v: string): boolean => {
  try {
    globalThis.localStorage.setItem(k, v)
    return true
  } catch {
    return false
  }
}

export const readFarm = (userId: string) => readLocal(key(userId))
// best effort: the server still has the last sent save
export const writeFarm = (userId: string, v: string) => void writeLocal(key(userId), v)
