// RevenueCat webhook: keeps public.subscriptions in step with the store.
// Set the same value in RevenueCat's "Authorization header" and in REVENUECAT_WEBHOOK_AUTH.
import { adminClient } from "../_shared/push.ts";

const HANDLED = new Set(["INITIAL_PURCHASE", "RENEWAL", "CANCELLATION", "EXPIRATION"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function authorized(req: Request): boolean {
  const expected = Deno.env.get("REVENUECAT_WEBHOOK_AUTH");
  const got = req.headers.get("authorization") ?? "";
  if (!expected || got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
  if (!authorized(req)) return new Response("unauthorized", { status: 401 });

  const e = (await req.json().catch(() => null))?.event;
  if (!e?.id || !e.type) return new Response("bad request", { status: 400 });
  // Other event types and anonymous (never logged-in) users carry nothing for us: ack so RC stops retrying.
  if (!HANDLED.has(e.type) || !UUID.test(e.app_user_id ?? "")) return new Response("ignored");

  // CANCELLATION only turns off auto-renew: access lasts until expiration_at_ms, so active = expiry still ahead.
  // A refund cancellation (or EXPIRATION) has an expiry that has already passed → inactive.
  const { data, error } = await adminClient().rpc("apply_revenuecat_event", {
    p_event_id: e.id,
    p_user_id: e.app_user_id,
    p_entitlements: e.entitlement_ids?.length ? e.entitlement_ids : ["pro"],
    p_expires_at: e.expiration_at_ms ? new Date(e.expiration_at_ms).toISOString() : null,
    p_event_at: new Date(e.event_timestamp_ms ?? Date.now()).toISOString(),
  });
  if (error) {
    console.error("apply_revenuecat_event", error.message);
    return new Response("error", { status: 500 }); // RevenueCat retries
  }
  return new Response(data ? "ok" : "duplicate");
});
