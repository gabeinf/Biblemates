/** The farm's copy on this device. A farm is 10 to 40 KB, too big for the secure store the other day stores use. */
import Storage from 'expo-sqlite/kv-store'

const key = (userId: string) => `pasture:v1:${userId}`

export const readFarm = (userId: string): string | null => {
  try {
    return Storage.getItemSync(key(userId))
  } catch {
    return null
  }
}
export const writeFarm = (userId: string, v: string) => {
  try {
    Storage.setItemSync(key(userId), v)
  } catch {
    // best effort: the server still has the last sent save
  }
}
