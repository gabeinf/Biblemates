import { supabase } from '../lib/supabase';
import type { Circle, CircleMember, Profile } from '../types/db';
import type { Feed } from '../lib/circle-feed';
import { isMissing } from './rewards';

function unwrap<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

/** The (single) circle the current user belongs to, or null. */
export async function getMyCircle(userId: string): Promise<Circle | null> {
  const { data, error } = await supabase
    .from('circle_members')
    .select('circle:circles(*)')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.circle as unknown as Circle) ?? null;
}

export async function createCircle(name: string): Promise<Circle> {
  return unwrap(await supabase.rpc('create_circle', { circle_name: name.trim() }));
}

export async function joinCircle(code: string): Promise<Circle> {
  return unwrap(await supabase.rpc('join_circle', { code: code.trim().toUpperCase() }));
}

export async function leaveCircle(): Promise<void> {
  unwrap(await supabase.rpc('leave_circle'));
}

/** What only the owner may do; the server checks it. Each is safe to repeat, and answers with the circle as it is now. */
export type CircleChange =
  | { do: 'rename'; name: string }
  | { do: 'code' }
  | { do: 'open'; open: boolean }
  | { do: 'remove'; userId: string };

export async function changeCircle(c: CircleChange): Promise<Circle> {
  return unwrap(
    await (c.do === 'rename'
      ? supabase.rpc('rename_circle', { p_name: c.name })
      : c.do === 'code'
        ? supabase.rpc('refresh_invite_code')
        : c.do === 'open'
          ? supabase.rpc('set_circle_open', { p_open: c.open })
          : supabase.rpc('remove_member', { p_user: c.userId })),
  );
}

/** What I have to be told once: removed from my circle, or now its owner. */
export type CircleNews = 'removed' | 'owner';

export async function getNews(userId: string): Promise<CircleNews | null> {
  const { data, error } = await supabase
    .from('circle_news')
    .select('kind')
    .eq('user_id', userId)
    .eq('seen', false)
    .maybeSingle();
  if (isMissing(error)) return null;
  if (error) throw new Error(error.message);
  return (data?.kind as CircleNews | undefined) ?? null;
}

export async function markNewsSeen(userId: string): Promise<void> {
  unwrap(await supabase.from('circle_news').update({ seen: true }).eq('user_id', userId));
}

export async function getMembers(circleId: string): Promise<CircleMember[]> {
  const members = unwrap(
    await supabase.from('circle_members').select('*').eq('circle_id', circleId).order('joined_at'),
  ) as Omit<CircleMember, 'profile'>[];
  const profiles = unwrap(
    await supabase.from('profiles').select('id, display_name, avatar_url').in('id', members.map((m) => m.user_id)),
  ) as Profile[];
  return members.map((m) => ({ ...m, profile: profiles.find((p) => p.id === m.user_id) ?? null }));
}

/** The last 14 days of my circle (SQL `circle_feed`), with who nudged or prayed for me (`mine`, missing on an older server). Null on a server that does not have it yet. */
export async function getActivity(): Promise<Feed | null> {
  const { data, error } = await supabase.rpc('circle_feed');
  if (isMissing(error)) return null;
  if (error) throw new Error(error.message);
  const feed = data as (Feed & { mine?: Feed['items'] }) | null;
  if (!Array.isArray(feed?.items)) throw new Error('bad circle_feed answer');
  return { alone: feed.alone, items: [...feed.items, ...(feed.mine ?? [])] };
}

/** A copy of one of my notes, for the circle to read. `id` is made by the caller, so a retry shares it once. */
export type NoteShare = { id: string; book: string; chapter: number; verses: number[]; body: string };

export async function shareNote(n: NoteShare): Promise<void> {
  unwrap(
    await supabase.rpc('share_circle_note', {
      p_id: n.id,
      p_book: n.book,
      p_chapter: n.chapter,
      p_verses: n.verses,
      p_body: n.body,
    }),
  );
}

export async function changeNote({ action, id }: { action: 'delete' | 'report'; id: string }): Promise<void> {
  unwrap(await supabase.rpc(`${action}_circle_note`, { p_note: id }));
}

/** What a joiner sees before signing up: the circle behind an invite code. `null` when no circle has it. Throws CIRCLE_CLOSED and CODE_REPLACED. Read-only; works signed out. */
export async function previewCircle(code: string): Promise<{ name: string; members: number } | null> {
  const { data, error } = await supabase.rpc('preview_circle', { code: code.trim().toUpperCase() });
  if (error) throw new Error(error.message);
  const row = (Array.isArray(data) ? data[0] : data) as { name: string; members: number } | null | undefined;
  return row ? { name: row.name, members: Number(row.members) } : null;
}
