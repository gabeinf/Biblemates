// deno-lint-ignore-file no-explicit-any
// Invoked hourly by pg_cron. Sends at most one reminder per user per local day,
// at their chosen hour, and only if they haven't already done today's reading.
// First it reads what became of the pushes of the last hour (checkReceipts).
// Also about the shared streak (SQL streak_reminder), for a streak of 2 or more and outside quiet hours: in the evening to
// whoever the day still waits for, and once on the morning after a missed day that can be repaired. Never says who missed it.
import { adminClient, isAuthorized } from "../_shared/push.ts";
import { checkReceipts, inQuietHours, localNow, type Push, sendExpoPush } from "../_shared/send.ts";
import { eveningBody, morningBody, type Streak } from "../_shared/words.ts";

const EVENING_HOUR = 20;
const MORNING_HOUR = 9;
const MIN_STREAK = 2;

function daysBetween(fromIso: string, toIso: string) {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86_400_000);
}

async function streakPushes(admin: any): Promise<number> {
  const { data: prefs } = await admin
    .from("notification_prefs")
    .select("user_id, timezone, quiet_start, quiet_end, last_streak_nudge_on")
    .eq("daily_reminder", true);
  const due = (prefs ?? [])
    .map((p: any) => ({ ...p, local: localNow(p.timezone) }))
    .filter((p: any) =>
      (p.local.hour === MORNING_HOUR || (p.local.hour === EVENING_HOUR && p.last_streak_nudge_on !== p.local.date)) &&
      !inQuietHours(p.local.hour, p.quiet_start, p.quiet_end)
    );
  if (!due.length) return 0;
  const { data: tokens } = await admin.from("push_tokens").select("token, user_id").in("user_id", due.map((p: any) => p.user_id));
  const messages: Push[] = [];
  for (const p of due) {
    const { data } = await admin.rpc("streak_reminder", { p_user: p.user_id });
    const s = data as Streak | null;
    const morning = p.local.hour === MORNING_HOUR;
    if (!s || s.n < MIN_STREAK || (morning ? !s.repair : !s.waiting)) continue;
    for (const t of tokens?.filter((t: any) => t.user_id === p.user_id) ?? []) {
      messages.push({
        userId: p.user_id,
        kind: "streak",
        message: {
          to: t.token,
          body: morning ? morningBody(s) : eveningBody(s),
          sound: "default",
          data: { url: morning ? "/streak" : "/today" },
        },
      });
    }
    if (morning) await admin.from("streak_people").update({ pushed: s.repair }).eq("user_id", p.user_id);
    else await admin.from("notification_prefs").update({ last_streak_nudge_on: p.local.date }).eq("user_id", p.user_id);
  }
  return await sendExpoPush(admin, messages);
}

Deno.serve(async (req) => {
  if (!isAuthorized(req)) return new Response("unauthorized", { status: 401 });
  const admin = adminClient();
  await checkReceipts(admin).catch((e) => console.error("receipts", e.message)); // never in the way of a reminder

  const { data: prefs, error } = await admin
    .from("notification_prefs")
    .select("user_id, reminder_hour, timezone, last_reminder_on")
    .eq("daily_reminder", true);
  if (error) return new Response(error.message, { status: 500 });

  const streaks = await streakPushes(admin);
  const due = (prefs ?? [])
    .map((p) => ({ ...p, local: localNow(p.timezone) }))
    .filter((p) => p.local.hour === p.reminder_hour && p.last_reminder_on !== p.local.date);
  if (!due.length) return Response.json({ sent: streaks });

  const userIds = due.map((p) => p.user_id);
  const { data: memberships } = await admin.from("circle_members").select("user_id, circle_id").in("user_id", userIds);
  const circleIds = [...new Set((memberships ?? []).map((m) => m.circle_id))];

  const { data: studies } = await admin
    .from("circle_studies")
    .select("id, circle_id, started_on, study_id, studies(total_days, study_days(day_number, title))")
    .in("circle_id", circleIds.length ? circleIds : ["00000000-0000-0000-0000-000000000000"])
    .order("created_at", { ascending: false });

  const { data: tokens } = await admin.from("push_tokens").select("token, user_id").in("user_id", userIds);

  const messages: Push[] = [];
  const reminded: { user_id: string; date: string }[] = [];

  for (const p of due) {
    const circleId = memberships?.find((m) => m.user_id === p.user_id)?.circle_id;
    // as the app chooses it (services/study.ts): the newest that has begun where they are, or else the newest
    const theirs = studies?.filter((s) => s.circle_id === circleId);
    const cs = theirs?.find((s) => s.started_on <= p.local.date) ?? theirs?.[0];
    const study = cs?.studies as any;

    let body = "Today's reading is ready. Take 5 minutes in the Word.";
    let title: string | undefined;
    let url = "/study"; // no active study to open yet
    const day = cs ? Math.max(daysBetween(cs.started_on, p.local.date) + 1, 1) : 0;
    if (cs && study && day <= study.total_days) { // over: the next one is about to begin
      const { count } = await admin
        .from("day_completions")
        .select("*", { count: "exact", head: true })
        .eq("user_id", p.user_id)
        .eq("circle_study_id", cs.id)
        .eq("day_number", day);
      if (count) {
        reminded.push({ user_id: p.user_id, date: p.local.date });
        continue; // already read today
      }
      const dayTitle = study.study_days?.find((d: { day_number: number }) => d.day_number === day)?.title;
      if (dayTitle) title = `Day ${day} is here: ${dayTitle}`;
      url = "/guided";
    }

    for (const t of tokens?.filter((t) => t.user_id === p.user_id) ?? []) {
      messages.push({ userId: p.user_id, kind: "reminder", message: { to: t.token, title, body, sound: "default", data: { url } } });
    }
    reminded.push({ user_id: p.user_id, date: p.local.date });
  }

  const sent = await sendExpoPush(admin, messages);
  for (const r of reminded) {
    await admin.from("notification_prefs").update({ last_reminder_on: r.date }).eq("user_id", r.user_id);
  }
  return Response.json({ sent: sent + streaks });
});
