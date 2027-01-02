// Sending, and what became of it. No imports, so apps/mobile/src/lib/push-send.test.ts can run it.

export type PushMessage = {
  to: string;
  title?: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: "default";
};
/** Whom a message is for and why, for push_log. Not sent to Expo. */
export type Push = { userId: string; kind: string; activityId?: string; message: PushMessage };

// The part of the Supabase client used here.
// deno-lint-ignore no-explicit-any
type Admin = { from: (table: string) => any };

const EXPO = "https://exp.host/--/api/v2/push";
const DEFAULT_ZONE = "America/New_York";
const DAY_MS = 86_400_000;

/** Hour (0-23) and ISO date (YYYY-MM-DD) for `now` in the given IANA timezone. One it does not know counts as the app's default: it must not stop everybody's pushes. */
export function localNow(timeZone: string, now = new Date()): { hour: number; date: string } {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    return localNow(DEFAULT_ZONE, now);
  }
  const parts = format.formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { hour: Number(get("hour")), date: `${get("year")}-${get("month")}-${get("day")}` };
}

export function inQuietHours(hour: number, start: number | null, end: number | null): boolean {
  if (start == null || end == null || start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

type Answer = { status?: string; id?: string; message?: string; details?: { error?: string } };

/** Why Expo, Apple or Google refused; Expo's message can hold the token, which is never logged. */
const reason = (a: Answer | undefined) =>
  a?.status === "ok"
    ? null
    : [a?.details?.error, a?.message?.replace(/Expo(nent)?PushToken\[[^\]]*\]/g, "<token>")].filter(Boolean).join(": ") || "no answer";

async function ask(path: string, body: unknown) {
  const res = await fetch(`${EXPO}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const answer = await res.json().catch(() => null);
  if (!res.ok || !answer?.data) throw new Error(answer?.errors?.[0]?.code ?? `http ${res.status}`);
  return answer.data;
}

/** A phone that removed the app, or took its permission back. */
const forget = async (admin: Admin, tokens: string[]) => {
  if (tokens.length) await admin.from("push_tokens").delete().in("token", tokens);
};

/** Sends via the Expo push service, writes each push to push_log, and returns how many Expo took. */
export async function sendExpoPush(admin: Admin, pushes: Push[]): Promise<number> {
  let taken = 0;
  for (let i = 0; i < pushes.length; i += 100) {
    const chunk = pushes.slice(i, i + 100);
    let tickets: Answer[];
    try {
      tickets = await ask("send", chunk.map((p) => p.message));
    } catch (e) {
      tickets = chunk.map(() => ({ details: { error: String((e as Error).message) } }));
    }
    const now = new Date().toISOString();
    const rows = chunk.map((p, k) => ({
      user_id: p.userId,
      activity_id: p.activityId ?? null,
      kind: p.kind,
      token: p.message.to,
      ticket: tickets[k]?.id ?? null,
      error: reason(tickets[k]),
      checked_at: tickets[k]?.id ? null : now, // no receipt will come
    }));
    for (const r of rows) if (r.error) console.error("push refused", r.kind, r.error);
    taken += rows.filter((r) => !r.error).length;
    const { error } = await admin.from("push_log").insert(rows);
    if (error) console.error("push_log", error.message);
    await forget(admin, chunk.filter((_, k) => tickets[k]?.details?.error === "DeviceNotRegistered").map((p) => p.message.to));
  }
  return taken;
}

/**
 * A ticket only says that Expo took the push. Whether Apple or Google did is in its receipt, ready after 15 minutes and kept for a
 * day; a missing APNs key shows up nowhere else. Called every hour.
 * shortcut: 1000 receipts an hour; loop here when more are sent.
 */
export async function checkReceipts(admin: Admin, now = Date.now()) {
  const ago = (ms: number) => new Date(now - ms).toISOString();
  await admin.from("push_log").delete().lt("created_at", ago(14 * DAY_MS));
  const { data, error } = await admin.from("push_log").select("id, kind, token, ticket, created_at").is("checked_at", null)
    .lt("created_at", ago(15 * 60_000)).order("created_at").limit(1000);
  if (error) throw new Error(error.message);
  const waiting = (data ?? []) as { id: number; kind: string; token: string; ticket: string; created_at: string }[];
  if (!waiting.length) return;
  const receipts = await ask("getReceipts", { ids: waiting.map((w) => w.ticket) }) as Record<string, Answer>;

  const byError = new Map<string | null, number[]>();
  const dead: string[] = [];
  for (const w of waiting) {
    const r = receipts[w.ticket];
    if (!r && Date.parse(w.created_at) > now - DAY_MS) continue; // not ready: next hour
    const why = r ? reason(r) : "no receipt";
    if (why) console.error("push not delivered", w.kind, why);
    if (r?.details?.error === "DeviceNotRegistered") dead.push(w.token);
    byError.set(why, [...(byError.get(why) ?? []), w.id]);
  }
  for (const [why, ids] of byError) {
    await admin.from("push_log").update({ error: why, checked_at: new Date(now).toISOString() }).in("id", ids);
  }
  await forget(admin, dead);
}
