/**
 * The Bible text for the older reader and the guided steps: from the files in the app (lib/bible-text.ts), never the network.
 * To add a licensed translation from a server later, keep this signature and fetch it here.
 */
import { getBook } from '../constants/books'
import { getChapterText } from '../lib/bible-text'
import type { BibleChapter, TranslationId } from '../types/bible'

export async function getChapter(
  translation: TranslationId,
  bookId: string,
  chapter: number,
): Promise<BibleChapter> {
  return {
    translation,
    bookId,
    chapter,
    reference: `${getBook(bookId).name} ${chapter}`,
    verses: getChapterText(bookId, chapter, translation)
      .filter((v) => v.text) // left out of this translation
      .map((v) => ({ bookId, chapter, ...v })),
  }
}
