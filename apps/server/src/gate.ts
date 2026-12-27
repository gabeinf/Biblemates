/** Who may spend Claude tokens: pure decision + in-memory rate limiter (no env or DB, so it is unit-testable). */
import type { AskErrorCode } from "@biblemates/shared";

export type GateInput = {
  subscribed: boolean;
  recentCount: number;
  perMinute: number;
};
export type GateDecision =
  { ok: true } | { ok: false; code: Extract<AskErrorCode, "paywall" | "rate_limited">; message: string };

export function decideGate(i: GateInput): GateDecision {
  if (i.recentCount >= i.perMinute) {
    return {
      ok: false,
      code: "rate_limited",
      message: "You're sending messages too fast. Wait a minute and try again.",
    };
  }
  if (!i.subscribed) {
    return {
      ok: false,
      code: "paywall",
      message: "We can't see your subscription yet. If you have just started it, try again in a minute.",
    };
  }
  return { ok: true };
}

/**
 * Sliding one-minute window per user. Counts only allowed messages (`hit`).
 * shortcut: per-process memory, resets on restart and isn't shared across instances; move to Redis when we run more than one.
 */
export function createRateLimiter(now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  const recent = (userId: string) => {
    const fresh = (hits.get(userId) ?? []).filter((t) => now() - t < 60_000);
    if (fresh.length) hits.set(userId, fresh);
    else hits.delete(userId);
    return fresh;
  };
  return {
    count: (userId: string) => recent(userId).length,
    hit: (userId: string) => hits.set(userId, [...recent(userId), now()]),
  };
}
