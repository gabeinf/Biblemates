export type TranslationId = 'kjv' | 'web' | 'asv';

export interface BibleBook {
  /** USFM code, e.g. 'JHN'. This is what we store in the database. */
  id: string;
  name: string;
  chapters: number;
  testament: 'OT' | 'NT';
}

export interface BibleVerse {
  bookId: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface BibleChapter {
  translation: TranslationId;
  bookId: string;
  chapter: number;
  reference: string;
  verses: BibleVerse[];
}

export interface PassageRef {
  bookId: string;
  chapter: number;
  verseStart?: number | null;
  verseEnd?: number | null;
}
