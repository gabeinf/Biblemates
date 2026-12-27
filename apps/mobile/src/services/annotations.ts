import { supabase } from '../lib/supabase';
import type { Bookmark } from '../types/db';

export async function getBookmarks(): Promise<Bookmark[]> {
  const { data, error } = await supabase.from('bookmarks').select('*').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

/** `at`: when it was made, for one that is put back. */
export type BookmarkChange = { bookId: string; chapter: number; verses: number[]; on: boolean; at?: string };

export async function toggleBookmark({ bookId, chapter, verses, on, at }: BookmarkChange) {
  const table = supabase.from('bookmarks');
  const { error } = on
    ? await table.upsert(
        verses.map((verse) => ({ book_id: bookId, chapter, verse, ...(at && { created_at: at }) })),
      )
    : await table.delete().match({ book_id: bookId, chapter }).in('verse', verses);
  if (error) throw new Error(error.message);
}
