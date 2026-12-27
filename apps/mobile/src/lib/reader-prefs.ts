/**
 * On-device reader state (last chapter + translation) so the Bible opens instantly on launch without waiting for the
 * network. The server copy in `reading_positions` is the cross-device fallback.
 */
import { useSyncExternalStore } from 'react'
import { TRANSLATIONS } from '../constants/books'
import type { PassageRef, TranslationId } from '../types/bible'
import { readSaved, writeSaved } from './quest-store'

const POSITION_KEY = 'bible:lastPosition'
const TRANSLATION_KEY = 'bible:translation'

let translation: TranslationId | undefined
const listeners = new Set<() => void>()

/** The KJV until the player picks another one, also when the saved one is no longer offered. */
export function getLastTranslation(): TranslationId {
  if (!translation) {
    const saved = readSaved(TRANSLATION_KEY)
    translation = TRANSLATIONS.find((t) => t.id === saved)?.id ?? 'kjv'
  }
  return translation
}

export function setLastTranslation(t: TranslationId) {
  translation = t
  writeSaved(TRANSLATION_KEY, t)
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
/** The chosen translation, the same on every screen that shows Bible text. */
export const useTranslation = () =>
  useSyncExternalStore(subscribe, getLastTranslation, getLastTranslation)

export function getLastPosition(): PassageRef | null {
  const raw = readSaved(POSITION_KEY)
  if (!raw) return null
  try {
    const { bookId, chapter } = JSON.parse(raw)
    return typeof bookId === 'string' && typeof chapter === 'number' ? { bookId, chapter } : null
  } catch {
    return null
  }
}

export function setLastPosition(bookId: string, chapter: number) {
  writeSaved(POSITION_KEY, JSON.stringify({ bookId, chapter }))
}
