import { supabase } from '../lib/supabase';
import type { EncouragementKind, PrayerRequest, Reflection } from '../types/db';

const WITH_ENCOURAGEMENTS = '*, encouragements(*)';

/** All of mine, and what my circle shared, newest first. Apart, so that the others' never push mine over the server's row limit. */
export async function getReflections(userId: string): Promise<Reflection[]> {
  const all = () => supabase.from('reflections').select(WITH_ENCOURAGEMENTS);
  const newest = { ascending: false };
  const parts = await Promise.all([
    all().eq('user_id', userId).order('created_at', newest),
    all().neq('user_id', userId).order('created_at', newest),
  ]);
  for (const { error } of parts) if (error) throw new Error(error.message);
  return parts
    .flatMap(({ data }) => (data ?? []) as Reflection[])
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

export async function deleteReflection(id: string) {
  const { error } = await supabase.from('reflections').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function encourage(params: {
  /** Made on the phone, like a reflection's: no other key covers a prayer that is not about a post. */
  id: string;
  circleId: string;
  toUser: string;
  kind: EncouragementKind;
  reflectionId?: string;
  prayerRequestId?: string;
}) {
  const { error } = await supabase.from('encouragements').insert({
    id: params.id,
    circle_id: params.circleId,
    to_user: params.toUser,
    kind: params.kind,
    reflection_id: params.reflectionId ?? null,
    prayer_request_id: params.prayerRequestId ?? null,
  });
  // 23505 = already encouraged; treat as success.
  if (error && error.code !== '23505') throw new Error(error.message);
}

export async function getPrayerRequests(circleId: string): Promise<PrayerRequest[]> {
  const { data, error } = await supabase
    .from('prayer_requests')
    .select(WITH_ENCOURAGEMENTS)
    .eq('circle_id', circleId)
    .is('answered_at', null)
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) throw new Error(error.message);
  return data;
}

export async function markPrayerAnswered(id: string) {
  const { error } = await supabase.from('prayer_requests').update({ answered_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}
