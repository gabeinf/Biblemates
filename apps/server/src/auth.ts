import { supabaseAdmin } from "./clients";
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

/** A renewal is heard a little after the end it moves; one that did not come says so itself (active: false). */
const RENEWAL_MS = 3_600_000;

/** True when the user has an unexpired active entitlement (written by the RevenueCat webhook). */
async function isSubscribed(userId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("subscriptions")
    .select("expires_at")
    .eq("user_id", userId)
    .eq("active", true);
  if (error) throw error;
  return data.some((r) => !r.expires_at || new Date(r.expires_at).getTime() + RENEWAL_MS > Date.now());
}

/**
 * Call before spending Claude tokens: only for subscribers, within the per-minute limit. Allowed calls count toward it.
 * Throws on a lookup failure (callers answer "failed"), so an outage never grants free access silently.
 */
export async function gateChat(userId: string): Promise<GateDecision> {
  const decision = decideGate({
    subscribed: await isSubscribed(userId),
    recentCount: limiter.count(userId),
    perMinute: env.CHAT_RATE_PER_MINUTE,
  });
  if (decision.ok) limiter.hit(userId);
  return decision;
}
