import { supabaseAdmin } from "./clients";
import { pg } from "./db";
import { env } from "./env";
import { createRateLimiter, decideGate, type GateDecision } from "./gate";

/**
 * Resolves a Supabase access token (from `Authorization: Bearer …` or the
 * Socket.IO handshake) to a user id. Returns null when missing or invalid.
 */
export async function userIdFromToken(token: string | undefined | null): Promise<string | null> {
  if (!token) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

export function bearer(header: string | undefined): string | null {
  const match = header?.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

const limiter = createRateLimiter();

/** True when the user has an unexpired active entitlement (written by the RevenueCat webhook). */
async function isSubscribed(userId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("subscriptions")
    .select("expires_at")
    .eq("user_id", userId)
    .eq("active", true);
  if (error) throw error;
  return data.some((r) => !r.expires_at || new Date(r.expires_at) > new Date());
}

/**
 * Call before spending Claude tokens. Allowed calls count toward the rate limit.
 * Throws on a lookup failure (callers answer "failed"), so an outage never grants free access silently.
 */
export async function gateChat(userId: string): Promise<GateDecision> {
  const subscribed = await isSubscribed(userId);
  const [{ n }] = subscribed
    ? [{ n: 0 }]
    : await pg<{ n: number }[]>`
        select coalesce(sum(used), 0)::int as n from chat_usage where user_id = ${userId}`;
  const decision = decideGate({
    subscribed,
    freeUsed: n,
    freeLimit: env.FREE_MESSAGES,
    recentCount: limiter.count(userId),
    perMinute: env.CHAT_RATE_PER_MINUTE,
  });
  if (decision.ok) {
    limiter.hit(userId);
    // Counted here, in a table clients can't touch, so deleting conversations never refunds a message.
    // shortcut: read-then-increment, so parallel asks can overshoot the limit by a few; the rate limiter bounds it.
    await pg`
      insert into chat_usage (user_id, used) values (${userId}, 1)
      on conflict (user_id) do update set used = chat_usage.used + 1`;
  }
  return decision;
}
