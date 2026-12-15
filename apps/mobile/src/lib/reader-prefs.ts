/**
 * On-device reader state (last chapter + translation) so the Bible tab can open
 * instantly on launch without waiting for the network. The server copy in
 * `reading_positions` is the cross-device fallback. Native uses expo-secure-store's
 * sync API; web has no keychain, so it falls back to localStorage.
 */
import { Platform } from 'react-native'
import { getItem, setItem } from 'expo-secure-store'
import type { PassageRef, TranslationId } from '../types/bible'

const POSITION_KEY = 'bible:lastPosition'
const TRANSLATION_KEY = 'bible:translation'

function read(key: string) {
  try {
    return (Platform.OS === 'web' ? globalThis.localStorage?.getItem(key) : getItem(key)) ?? null
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(key, value)
    else setItem(key, value)
  } catch {
    // best-effort
  }
}

export function getLastTranslation(): TranslationId {
  return (read(TRANSLATION_KEY) as TranslationId) || 'web'
}

export function setLastTranslation(t: TranslationId) {
  write(TRANSLATION_KEY, t)
}

export function getLastPosition(): PassageRef | null {
  const raw = read(POSITION_KEY)
  if (!raw) return null
  try {
    const { bookId, chapter } = JSON.parse(raw)
    return typeof bookId === 'string' && typeof chapter === 'number' ? { bookId, chapter } : null
  } catch {
    return null
  }
}

export function setLastPosition(bookId: string, chapter: number) {
  write(POSITION_KEY, JSON.stringify({ bookId, chapter }))
}
