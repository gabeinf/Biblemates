/**
 * The King James Version, the World English Bible and the American Standard Version (all public domain), bundled with the
 * app so reading never needs the network. One JSON file per book (data/<translation>/<ID>.json: chapters, each an array of
 * verse strings), loaded on first use. All three number verses as the KJV does; a verse a translation leaves out is ''.
 * Regenerate with scripts/gen-kjv.mjs and scripts/gen-translations.mjs.
 */
import { BOOKS } from '../constants/books'
import { ASV } from '../data/asv'
import { WEB } from '../data/web'
import type { TranslationId } from '../types/bible'

const KJV: Record<string, () => string[][]> = {
  GEN: () => require('../data/kjv/GEN.json'),
  EXO: () => require('../data/kjv/EXO.json'),
  LEV: () => require('../data/kjv/LEV.json'),
  NUM: () => require('../data/kjv/NUM.json'),
  DEU: () => require('../data/kjv/DEU.json'),
  JOS: () => require('../data/kjv/JOS.json'),
  JDG: () => require('../data/kjv/JDG.json'),
  RUT: () => require('../data/kjv/RUT.json'),
  '1SA': () => require('../data/kjv/1SA.json'),
  '2SA': () => require('../data/kjv/2SA.json'),
  '1KI': () => require('../data/kjv/1KI.json'),
  '2KI': () => require('../data/kjv/2KI.json'),
  '1CH': () => require('../data/kjv/1CH.json'),
  '2CH': () => require('../data/kjv/2CH.json'),
  EZR: () => require('../data/kjv/EZR.json'),
  NEH: () => require('../data/kjv/NEH.json'),
  EST: () => require('../data/kjv/EST.json'),
  JOB: () => require('../data/kjv/JOB.json'),
  PSA: () => require('../data/kjv/PSA.json'),
  PRO: () => require('../data/kjv/PRO.json'),
  ECC: () => require('../data/kjv/ECC.json'),
  SNG: () => require('../data/kjv/SNG.json'),
  ISA: () => require('../data/kjv/ISA.json'),
  JER: () => require('../data/kjv/JER.json'),
  LAM: () => require('../data/kjv/LAM.json'),
  EZK: () => require('../data/kjv/EZK.json'),
  DAN: () => require('../data/kjv/DAN.json'),
  HOS: () => require('../data/kjv/HOS.json'),
  JOL: () => require('../data/kjv/JOL.json'),
  AMO: () => require('../data/kjv/AMO.json'),
  OBA: () => require('../data/kjv/OBA.json'),
  JON: () => require('../data/kjv/JON.json'),
  MIC: () => require('../data/kjv/MIC.json'),
  NAM: () => require('../data/kjv/NAM.json'),
  HAB: () => require('../data/kjv/HAB.json'),
  ZEP: () => require('../data/kjv/ZEP.json'),
  HAG: () => require('../data/kjv/HAG.json'),
  ZEC: () => require('../data/kjv/ZEC.json'),
  MAL: () => require('../data/kjv/MAL.json'),
  MAT: () => require('../data/kjv/MAT.json'),
  MRK: () => require('../data/kjv/MRK.json'),
  LUK: () => require('../data/kjv/LUK.json'),
  JHN: () => require('../data/kjv/JHN.json'),
  ACT: () => require('../data/kjv/ACT.json'),
  ROM: () => require('../data/kjv/ROM.json'),
  '1CO': () => require('../data/kjv/1CO.json'),
  '2CO': () => require('../data/kjv/2CO.json'),
  GAL: () => require('../data/kjv/GAL.json'),
  EPH: () => require('../data/kjv/EPH.json'),
  PHP: () => require('../data/kjv/PHP.json'),
  COL: () => require('../data/kjv/COL.json'),
  '1TH': () => require('../data/kjv/1TH.json'),
  '2TH': () => require('../data/kjv/2TH.json'),
  '1TI': () => require('../data/kjv/1TI.json'),
  '2TI': () => require('../data/kjv/2TI.json'),
  TIT: () => require('../data/kjv/TIT.json'),
  PHM: () => require('../data/kjv/PHM.json'),
  HEB: () => require('../data/kjv/HEB.json'),
  JAS: () => require('../data/kjv/JAS.json'),
  '1PE': () => require('../data/kjv/1PE.json'),
  '2PE': () => require('../data/kjv/2PE.json'),
  '1JN': () => require('../data/kjv/1JN.json'),
  '2JN': () => require('../data/kjv/2JN.json'),
  '3JN': () => require('../data/kjv/3JN.json'),
  JUD: () => require('../data/kjv/JUD.json'),
  REV: () => require('../data/kjv/REV.json'),
}

const FILES = { kjv: KJV, web: WEB, asv: ASV }

function book(translation: TranslationId, bookId: string): string[][] {
  const load = FILES[translation][bookId]
  if (!load) throw new Error(`Unknown book id: ${bookId}`)
  return load() // require() keeps what it has read
}

export type Verse = { verse: number; text: string }

/** The verses of one chapter (1-based), or [] when the chapter does not exist. */
export function getChapterText(
  bookId: string,
  chapter: number,
  translation: TranslationId = 'kjv',
): Verse[] {
  const verses = book(translation, bookId)[chapter - 1] ?? []
  return verses.map((text, i) => ({ verse: i + 1, text }))
}

export type SearchHit = { bookId: string; chapter: number; verse: number; text: string }

/**
 * Verse-text search: every word of the query must appear (whole word, any case). Results come in Bible order, capped at `limit`. Loads every book on first use, which is why it is one pass.
 */
export function searchVerses(
  query: string,
  limit = 50,
  translation: TranslationId = 'kjv',
): SearchHit[] {
  const words = query
    .toLowerCase()
    .replace(/’/g, "'")
    .match(/[a-z]+(?:'[a-z]+)*/g)
  if (!words?.length) return []
  // Words are only [a-z'], nothing to escape. The WEB writes ’ for both an apostrophe and a closing quote.
  const res = words.map(
    (w) => new RegExp(`(^|[^a-z'’]|(^|[^a-z])['’])${w.replace(/'/g, "['’]")}(?!['’]?[a-z])`, 'i'),
  )
  const hits: SearchHit[] = []
  for (const { id } of BOOKS) {
    const chapters = book(translation, id)
    for (let c = 0; c < chapters.length; c++) {
      for (let v = 0; v < chapters[c].length; v++) {
        const text = chapters[c][v]
        if (res.every((re) => re.test(text))) {
          hits.push({ bookId: id, chapter: c + 1, verse: v + 1, text })
          if (hits.length >= limit) return hits
        }
      }
    }
  }
  return hits
}
