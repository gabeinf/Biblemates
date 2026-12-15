/**
 * Biblemates API (laptop in dev; see apps/server/Dockerfile and README for hosting).
 *
 *   GET  /health   liveness + which translation is searched
 *   POST /search   Scripture search by free text and/or mood (auth required)
 *   POST /ask      Scripture chat, whole answer at once (fallback for the socket)
 *
 * Chat (/ask and the socket) is gated: subscribers and users inside the free
 * allowance only, plus a per-user rate limit. Errors carry code "paywall" or
 * "rate_limited" (HTTP 402 / 429).
 *
 * Socket.IO on the same port streams chat answers:
 *   client → "ask" AskRequest
 *   server → "ask:start" → "ask:chunk"* → "ask:done" AskResponse | "ask:error"
 */
import { networkInterfaces } from "node:os";
import { buildApp } from "./app";
import { env } from "./env";
import { warmUp } from "./scripture";

const { app } = await buildApp();

// A stray rejected promise would otherwise be silent (or kill the process on newer Node); log it with the request logger.
process.on("unhandledRejection", (reason) => app.log.error(reason, "unhandledRejection"));

// ---------------------------------------------------------------- start

await app.listen({ port: env.PORT, host: env.HOST });
void warmUp();

const lan = Object.values(networkInterfaces())
  .flat()
  .find((i) => i && i.family === "IPv4" && !i.internal)?.address;
if (lan) console.log(`\nPhone on the same Wi-Fi: EXPO_PUBLIC_SERVER_URL=http://${lan}:${env.PORT}\n`);
