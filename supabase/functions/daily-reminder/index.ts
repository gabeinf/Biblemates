// deno-lint-ignore-file no-explicit-any
// Invoked hourly by pg_cron. Sends at most one reminder per user per local day,
// at their chosen hour, and only if they haven't already done today's reading.
// Also about the shared streak (SQL streak_reminder), for a streak of 2 or more and outside quiet hours: in the evening to
// whoever the day still waits for, and once on the morning after a missed day that can be repaired. Never says who missed it.
import { adminClient, inQuietHours, isAuthorized, localNow, type PushMessage, sendExpoPush } from "../_shared/push.ts";

const EVENING_HOUR = 20;
const MORNING_HOUR = 9;
const MIN_STREAK = 2;

function daysBetween(fromIso: string, toIso: string) {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86_400_000);
}

type Streak = { n: number; circle: boolean; in: number; of: number; waiting: boolean; repair: string | null };

function eveningBody(s: Streak) {
  return s.circle
    ? `${s.in} of ${s.of} are in. Your circle is waiting for you.`
    : `Your ${s.n} day streak is waiting for you.`;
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
  const messages: PushMessage[] = [];
  for (const p of due) {
    const { data } = await admin.rpc("streak_reminder", { p_user: p.user_id });
    const s = data as Streak | null;
    const morning = p.local.hour === MORNING_HOUR;
    if (!s || s.n < MIN_STREAK || (morning ? !s.repair : !s.waiting)) continue;
    for (const t of tokens?.filter((t: any) => t.user_id === p.user_id) ?? []) {
      messages.push({
        to: t.token,
        body: morning ? `Your ${s.circle ? "circle's " : ""}streak needs a repair.` : eveningBody(s),
        sound: "default",
        data: { url: morning ? "/streak" : "/today" },
      });
    }
    if (morning) await admin.from("streak_people").update({ pushed: s.repair }).eq("user_id", p.user_id);
    else await admin.from("notification_prefs").update({ last_streak_nudge_on: p.local.date }).eq("user_id", p.user_id);
  }
  await sendExpoPush(admin, messages);
  return messages.length;
}

Deno.serve(async (req) => {
  if (!isAuthorized(req)) return new Response("unauthorized", { status: 401 });
  const admin = adminClient();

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

  const { data: activeStudies } = await admin
    .from("circle_studies")
    .select("id, circle_id, started_on, study_id, studies(total_days, study_days(day_number, title))")
    .in("circle_id", circleIds.length ? circleIds : ["00000000-0000-0000-0000-000000000000"])
    .eq("status", "active");

  const { data: tokens } = await admin.from("push_tokens").select("token, user_id").in("user_id", userIds);

  const messages: PushMessage[] = [];
  const reminded: { user_id: string; date: string }[] = [];

  for (const p of due) {
    const circleId = memberships?.find((m) => m.user_id === p.user_id)?.circle_id;
    const cs = activeStudies?.find((s) => s.circle_id === circleId);
    const study = cs?.studies as any;

    let body = "Your circle's reading is ready. Take 5 minutes in the Word.";
    let title: string | undefined;
    let url = "/study"; // no active study to open yet
    if (cs && study) {
      const day = Math.min(Math.max(daysBetween(cs.started_on, p.local.date) + 1, 1), study.total_days);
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
      messages.push({ to: t.token, title, body, sound: "default", data: { url } });
    }
    reminded.push({ user_id: p.user_id, date: p.local.date });
  }

  await sendExpoPush(admin, messages);
  for (const r of reminded) {
    await admin.from("notification_prefs").update({ last_reminder_on: r.date }).eq("user_id", r.user_id);
  }
  return Response.json({ sent: messages.length + streaks });
});
