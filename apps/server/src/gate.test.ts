import { describe, expect, it } from "@jest/globals";
import { createRateLimiter, decideGate } from "./gate";

const base = { subscribed: false, freeUsed: 0, freeLimit: 5, recentCount: 0, perMinute: 10 };

describe("decideGate", () => {
  it("lets a free user under the allowance through", () => {
    expect(decideGate({ ...base, freeUsed: 4 })).toEqual({ ok: true });
  });
  it("returns a paywall error once the free allowance is used", () => {
    expect(decideGate({ ...base, freeUsed: 5 })).toMatchObject({ ok: false, code: "paywall" });
  });
  it("lets subscribers past the allowance", () => {
    expect(decideGate({ ...base, subscribed: true, freeUsed: 99 })).toEqual({ ok: true });
  });
  it("rate limits everyone, subscribers included", () => {
    expect(decideGate({ ...base, subscribed: true, recentCount: 10 })).toMatchObject({
      ok: false,
      code: "rate_limited",
    });
  });
  it("reports rate limit before paywall", () => {
    expect(decideGate({ ...base, freeUsed: 5, recentCount: 10 })).toMatchObject({
      code: "rate_limited",
    });
  });
});

describe("createRateLimiter", () => {
  it("counts hits per user and forgets them after a minute", () => {
    let t = 0;
    const rl = createRateLimiter(() => t);
    rl.hit("a");
    rl.hit("a");
    rl.hit("b");
    expect(rl.count("a")).toBe(2);
    expect(rl.count("b")).toBe(1);
    t = 60_000;
    expect(rl.count("a")).toBe(0);
  });
});
