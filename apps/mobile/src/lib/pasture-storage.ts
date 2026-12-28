/**
 * The farm's copy on this device. A farm is 10 to 40 KB, too big for the secure store the other day stores use.
 * Unlike the secure store (the iOS keychain) this one goes with the app: a reinstall starts empty.
 */
import Storage from 'expo-sqlite/kv-store'

const key = (userId: string) => `pasture:v1:${userId}`

export const readLocal = (k: string): string | null => {
  try {
    return Storage.getItemSync(k)
  } catch {
    return null
  }
}
/** False when it could not be saved. */
export const writeLocal = (k: string, v: string): boolean => {
  try {
    Storage.setItemSync(k, v)
    return true
  } catch {
    return false
  }
}

export const readFarm = (userId: string) => readLocal(key(userId))
// best effort: the server still has the last sent save
export const writeFarm = (userId: string, v: string) => void writeLocal(key(userId), v)
