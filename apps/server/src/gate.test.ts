import { describe, expect, it } from "@jest/globals";
import { createRateLimiter, decideGate } from "./gate";

const base = { subscribed: true, recentCount: 0, perMinute: 10 };

describe("decideGate", () => {
  it("lets subscribers through, and nobody else", () => {
    expect(decideGate(base)).toEqual({ ok: true });
    expect(decideGate({ ...base, subscribed: false })).toMatchObject({ ok: false, code: "paywall" });
  });
  it("rate limits subscribers", () => {
    expect(decideGate({ ...base, recentCount: 10 })).toMatchObject({ ok: false, code: "rate_limited" });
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
