import { supabase } from '../lib/supabase';
import { daysIn, todayIso } from '../lib/study-day';
import type { CircleStudy, DayCompletion, Study } from '../types/db';

export async function getActiveCircleStudy(circleId: string): Promise<CircleStudy | null> {
  const found = await readCircleStudy(circleId);
  if (found && (found.next || daysIn(found) < found.study.total_days + 2)) return found;
  // Nobody chose: the server begins the next one, once, when that day is over for everyone in the circle. A server without the
  // function, or no answer: the last day stays, and the next look asks again.
  const { data: began } = await supabase.rpc('keep_circle_study');
  return began ? readCircleStudy(circleId) : found;
}

/** The newest study that has begun here (before the first has: that one), and the one that begins later, if there is one. */
async function readCircleStudy(circleId: string): Promise<CircleStudy | null> {
  const rows = () => supabase.from('circle_studies').select('*, study:studies(*, days:study_days(*))').eq('circle_id', circleId);
  const newest = (q: ReturnType<typeof rows>) => q.order('created_at', { ascending: false }).limit(1).maybeSingle();
  const [begun, last] = await Promise.all([newest(rows().lte('started_on', todayIso())), newest(rows())]);
  const error = begun.error ?? last.error;
  if (error) throw new Error(error.message);
  const [now, later] = [begun.data ?? last.data, last.data] as unknown as (CircleStudy | null)[];
  if (!now) return null;
  for (const cs of [now, later]) cs?.study.days.sort((a, b) => a.day_number - b.day_number);
  return later && later.id !== now.id ? { ...now, next: later } : now;
}

export async function listStudies(): Promise<Study[]> {
  const { data, error } = await supabase.from('studies').select('*').order('title');
  if (error) throw new Error(error.message);
  // One that was taken back is still readable for the circle that is on it: not to pick. No status: a server from before it.
  return (data as Study[]).filter((s) => s.status !== 'draft').sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

export async function startStudy(studyId: string) {
  const { error } = await supabase.rpc('start_study', { p_study_id: studyId });
  if (error) throw new Error(error.message);
}

export async function getCompletions(circleStudyId: string): Promise<DayCompletion[]> {
  const { data, error } = await supabase.from('day_completions').select('*').eq('circle_study_id', circleStudyId);
  if (error) throw new Error(error.message);
  return data;
}

export async function markDayComplete(circleStudyId: string, dayNumber: number) {
  const { error } = await supabase
    .from('day_completions')
    .upsert({ circle_study_id: circleStudyId, day_number: dayNumber }, { ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}
