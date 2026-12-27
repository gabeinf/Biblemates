// RevenueCat webhook: keeps public.subscriptions in step with the store.
// Set the same value in RevenueCat's "Authorization header" and in REVENUECAT_WEBHOOK_AUTH.
import { adminClient } from "../_shared/push.ts";
import { callFor } from "./event.ts";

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
  const call = callFor(e);
  if (!call) return new Response("ignored"); // acknowledged, so RevenueCat stops retrying
  const { data, error } = await adminClient().rpc(call.fn, call.args);
  if (error) {
    console.error(call.fn, error.message);
    return new Response("error", { status: 500 }); // RevenueCat retries
  }
  return new Response(data ? "ok" : "duplicate");
});
