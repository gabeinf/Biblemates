// The words of a push. No imports, so Jest can read them: apps/mobile/src/lib/circle-people.test.ts holds the streak's to the app's own
// (lib/circle-people.ts), push-words.test.ts checks the circle's.

/** streak_reminder's answer. `circle`: somebody else counts today; without that the words speak to one person. */
export type Streak = { n: number; circle: boolean; in: number; of: number; waiting: boolean; repair: string | null };

export const inLine = (s: Pick<Streak, "in" | "of">) =>
  s.in === 0 ? "Nobody is in yet" : `${s.in} of ${s.of} ${s.in === 1 ? "is" : "are"} in`;

export const eveningBody = (s: Streak) =>
  s.circle ? `${inLine(s)}. Your circle is waiting for you.` : `Your ${s.n} day streak is waiting for you.`;

/** Never who missed it. */
export const morningBody = (s: Streak) => `Your ${s.circle ? "circle's " : ""}streak needs a repair.`;

/** A row of `activity`. */
export type Activity = {
  id: string;
  circle_id: string;
  actor_id: string;
  target_user_id: string | null;
  kind:
    | "joined"
    | "completed_reading"
    | "shared_reflection"
    | "prayer_request"
    | "encouraged"
    | "milestone"
    | "nudge"
    | "plan_completed"
    | "lit"
    | "all_in"
    // the circle's news only: no words, so never pushed
    | "lit_day"
    | "repaired"
    | "shared_note";
  subject_id: string | null;
  meta: Record<string, unknown>;
};

/** What was prayed for, as the server stores it (encouragements.tag). */
const TAGS = ["healing", "strength", "wisdom", "guidance", "peace", "joy"];

/** What a push says and the screen it opens; null for news that is not pushed (`meta.quiet`: told by another push, or too late for one). */
export function compose(a: Pick<Activity, "kind" | "meta">, actor: string, plan?: string): { title?: string; body: string; url: string } | null {
  const url = "/circle";
  if (a.meta?.quiet) return null;
  switch (a.kind) {
    case "nudge":
      return { body: `${actor} nudged you. Your fire is waiting.`, url: "/today" };
    case "lit":
      return { body: `${actor} lit their flame today.`, url };
    case "all_in":
      return { body: "Everyone is in. Your circle's fire is burning.", url };
    case "completed_reading":
      return { body: `${actor} finished today's reading. You're up next!`, url };
    case "shared_reflection":
      return {
        body: a.meta?.verse
          ? `${actor} shared a reflection on a verse you can read today.`
          : `${actor} shared something meaningful about today's reading.`,
        url,
      };
    case "prayer_request":
      return { body: a.meta?.post === "praise" ? `${actor} shared a praise with your circle.` : `${actor} shared a prayer request with your circle.`, url };
    case "encouraged": {
      if (a.meta?.kind !== "praying") return { body: `${actor} was encouraged by your reflection ❤️`, url };
      const tag = TAGS.find((t) => t === a.meta.tag);
      return { body: `${actor} prayed for you today${tag ? `: ${tag[0].toUpperCase()}${tag.slice(1)}` : ""}.`, url };
    }
    case "joined":
      return { title: "Biblemates", body: `${actor} joined your circle. Say hello!`, url };
    case "shared_note": // only a person's first of their day, the others are quiet
      return { body: `${actor} shared a note with your circle.`, url };
    case "milestone":
      return { title: "Milestone 🎉", body: `Your circle completed ${a.meta?.study_title ?? "a study"} together!`, url };
    case "plan_completed":
      return { title: "Biblemates", body: `${actor} finished ${plan ?? "a reading plan"}. Cheer them on!`, url };
    default:
      return null;
  }
}
