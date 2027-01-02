import type { Entry } from '../lib/journal'
import { supabase } from '../lib/supabase'

const PAGE = 1000

/** Safe to repeat: the server keeps the newest edit (trigger `journal_newest_wins`). */
export async function sendEntry(userId: string, e: Entry): Promise<void> {
  const { error } = await supabase.from('journal_entries').upsert({
    id: e.id,
    // named, so a flight that outlives a sign-out can never land in the next account
    user_id: userId,
    day: e.day,
    kind: e.kind,
    question: e.question,
    body: e.body,
    ref: e.ref,
    created_at: new Date(e.createdAt).toISOString(),
    edited_at: new Date(e.editedAt).toISOString(),
    deleted: !!e.deleted,
  })
  // the server's message can quote the row, which is the player's own words: only the code goes on
  if (error) throw Object.assign(new Error('journal not sent'), { code: error.code })
}

/** Refusals of this one entry that no retry fixes. It stays on the phone; the others still go. */
export const isRefusedEntry = (e: unknown) =>
  /^(22|23)|^42501$/.test(String((e as { code?: unknown } | null)?.code ?? ''))

export async function fetchEntries(): Promise<Entry[]> {
  const rows: Entry[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('journal_entries')
      .select('id, day, kind, question, body, ref, created_at, edited_at, deleted')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(
      ...data.map((r) => ({
        id: r.id,
        day: r.day,
        kind: r.kind,
        question: r.question,
        body: r.body,
        ref: r.ref,
        createdAt: Date.parse(r.created_at),
        editedAt: Date.parse(r.edited_at),
        deleted: r.deleted,
      })),
    )
    if (data.length < PAGE) return rows
  }
}
