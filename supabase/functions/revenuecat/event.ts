/** What a RevenueCat event says, as the call that writes it down. No Deno here, so Jest tests it (apps/mobile/src/lib/revenuecat-event.test.ts). */

// NON_RENEWING_PURCHASE is also how a gift from the dashboard arrives. BILLING_ISSUE brings the end of Apple's grace period.
const HANDLED = new Set([
  "INITIAL_PURCHASE", "RENEWAL", "CANCELLATION", "EXPIRATION", "UNCANCELLATION", "NON_RENEWING_PURCHASE", "SUBSCRIPTION_EXTENDED", "BILLING_ISSUE",
]);
/** These take something away: without an end of their own it ends now. */
const ENDING = new Set(["CANCELLATION", "EXPIRATION", "BILLING_ISSUE"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RevenueCatEvent = {
  id: string;
  type: string;
  app_user_id?: string;
  entitlement_ids?: string[] | null;
  store?: string;
  environment?: string;
  event_timestamp_ms?: number;
  expiration_at_ms?: number | null;
  grace_period_expiration_at_ms?: number | null;
  transferred_from?: unknown;
  transferred_to?: unknown;
};
export type Call = { fn: "apply_revenuecat_event" | "transfer_subscriptions"; args: Record<string, unknown> };

const players = (list: unknown): string[] =>
  Array.isArray(list) ? list.filter((id) => typeof id === "string" && UUID.test(id)) : [];

/** Null: other event types and anonymous (never logged-in) users carry nothing for us. */
export function callFor(e: RevenueCatEvent, now = Date.now()): Call | null {
  const at = new Date(e.event_timestamp_ms ?? now).toISOString();
  if (e.type === "TRANSFER") {
    const [to] = players(e.transferred_to);
    if (!to) return null;
    return { fn: "transfer_subscriptions", args: { p_event_id: e.id, p_from: players(e.transferred_from), p_to: to, p_event_at: at } };
  }
  if (!HANDLED.has(e.type) || !UUID.test(e.app_user_id ?? "")) return null;

  // CANCELLATION only turns off auto-renew: access lasts until expiration_at_ms, so active = expiry still ahead.
  // A refund cancellation (or EXPIRATION) has an expiry that has already passed → inactive.
  const ends = e.grace_period_expiration_at_ms ?? e.expiration_at_ms;
  // A gift has a row of its own: neither it nor a purchase beside it ends the other. Readers ask for any row, whatever its name.
  const names = e.entitlement_ids?.length ? e.entitlement_ids : ["pro"];
  return {
    fn: "apply_revenuecat_event",
    args: {
      p_event_id: e.id,
      p_user_id: e.app_user_id,
      p_entitlements: e.store === "PROMOTIONAL" ? names.map((n) => `${n}:gift`) : names,
      p_expires_at: ends ? new Date(ends).toISOString() : ENDING.has(e.type) ? at : null,
      p_event_at: at,
      p_sandbox: e.environment === "SANDBOX", // a TestFlight purchase counts too; the row only says so
    },
  };
}
