// The streak's words in a push. No imports, so apps/mobile/src/lib/circle-people.test.ts can hold them to the app's own (lib/circle-people.ts).

/** streak_reminder's answer. `circle`: somebody else counts today; without that the words speak to one person. */
export type Streak = { n: number; circle: boolean; in: number; of: number; waiting: boolean; repair: string | null };

export const inLine = (s: Pick<Streak, "in" | "of">) =>
  s.in === 0 ? "Nobody is in yet" : `${s.in} of ${s.of} ${s.in === 1 ? "is" : "are"} in`;

export const eveningBody = (s: Streak) =>
  s.circle ? `${inLine(s)}. Your circle is waiting for you.` : `Your ${s.n} day streak is waiting for you.`;

/** Never who missed it. */
export const morningBody = (s: Streak) => `Your ${s.circle ? "circle's " : ""}streak needs a repair.`;
