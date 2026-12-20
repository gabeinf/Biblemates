import { sc } from '../theme/study'
import { BOOKS } from './books'

/** Study tab book grid: the cell's abbreviation, a short name that fits the cell, and the category color key. */
export type Category =
  'law' | 'history' | 'poetry' | 'prophets' | 'gospels' | 'acts' | 'epistles' | 'revelation'
export const CATEGORY_COLOR: Record<Category, string> = sc.category

// Canonical order, same as BOOKS.
const ABBR = [
  'Gen',
  'Exod',
  'Lev',
  'Num',
  'Deut',
  'Josh',
  'Judg',
  'Ruth',
  '1 Sam',
  '2 Sam',
  '1 Kgs',
  '2 Kgs',
  '1 Chr',
  '2 Chr',
  'Ezra',
  'Neh',
  'Esth',
  'Job',
  'Ps',
  'Prov',
  'Eccl',
  'Song',
  'Isa',
  'Jer',
  'Lam',
  'Ezek',
  'Dan',
  'Hos',
  'Joel',
  'Amos',
  'Obad',
  'Jonah',
  'Mic',
  'Nah',
  'Hab',
  'Zeph',
  'Hag',
  'Zech',
  'Mal',
  'Matt',
  'Mark',
  'Luke',
  'John',
  'Acts',
  'Rom',
  '1 Cor',
  '2 Cor',
  'Gal',
  'Eph',
  'Phil',
  'Col',
  '1 Thes',
  '2 Thes',
  '1 Tim',
  '2 Tim',
  'Titus',
  'Phlm',
  'Heb',
  'Jas',
  '1 Pet',
  '2 Pet',
  '1 John',
  '2 John',
  '3 John',
  'Jude',
  'Rev',
]
const SHORT: Record<string, string> = {
  '1CO': '1 Corinth.',
  '2CO': '2 Corinth.',
  '1TH': '1 Thess.',
  '2TH': '2 Thess.',
  '1CH': '1 Chron.',
  '2CH': '2 Chron.',
  SNG: 'Song',
}

function categoryOf(i: number): Category {
  if (i < 5) return 'law'
  if (i < 17) return 'history'
  if (i < 22) return 'poetry'
  if (i < 39) return 'prophets'
  if (i < 43) return 'gospels'
  if (i === 43) return 'acts'
  if (i < 65) return 'epistles'
  return 'revelation'
}

export type BookMeta = {
  id: string
  abbr: string
  short: string
  category: Category
  testament: 'OT' | 'NT'
}

export const BOOK_META: BookMeta[] = BOOKS.map((b, i) => ({
  id: b.id,
  abbr: ABBR[i],
  short: SHORT[b.id] ?? b.name,
  category: categoryOf(i),
  testament: b.testament,
}))
