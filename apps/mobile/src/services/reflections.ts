import { supabase } from '../lib/supabase';
import type { EncouragementKind, PrayerRequest, Reflection } from '../types/db';

const WITH_ENCOURAGEMENTS = '*, encouragements(*)';

/** Mine, and what my circle shared: the access rules of the table decide. */
export async function getReflections(): Promise<Reflection[]> {
  const { data, error } = await supabase
    .from('reflections')
    .select(WITH_ENCOURAGEMENTS)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data;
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
