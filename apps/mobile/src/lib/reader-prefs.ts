/** The chosen translation, on the device. */
import { useSyncExternalStore } from 'react'
import { TRANSLATIONS } from '../constants/books'
import type { TranslationId } from '../types/bible'
import { readSaved, writeSaved } from './quest-store'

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
