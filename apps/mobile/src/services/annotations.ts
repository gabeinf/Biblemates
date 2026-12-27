import { supabase } from '../lib/supabase';
import type { Bookmark } from '../types/db';

export async function getBookmarks(): Promise<Bookmark[]> {
  const { data, error } = await supabase.from('bookmarks').select('*').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export async function toggleBookmark(bookId: string, chapter: number, verses: number[], on: boolean) {
  const table = supabase.from('bookmarks');
  const { error } = on
    ? await table.upsert(verses.map((verse) => ({ book_id: bookId, chapter, verse })))
    : await table.delete().match({ book_id: bookId, chapter }).in('verse', verses);
  if (error) throw new Error(error.message);
}
