Biblemates

Proeject Desrcription:
An interactive shared bible across devices determined by the users selected bible, being able to add highlights,
notes, and reminders for the friends and family to stay connected through the word. Push notifications will allow for
nudging and continuing in the Word alongside live guided bible study presentation tools for hosts to walk others through
the text.

Codebase Approach:
A monorepo that holds both the app and the server to communicate live sessions and the app in the same place.

Technologies:
React Native, TypeScript, Zod, Socket.io, Reanimated, Azure

---

Currently Working on:

What - v1 for TestFlight: circles, shared daily reading, Bible reader with highlights, 7-day group study, reflections, prayer, notifications

Why - Foundational piece to get users started

How - see "v1 architecture" below.

---

## v1 architecture

```
apps/mobile/src
  app/
    (auth)/                 sign up / sign in / onboarding (unchanged)
    (main)/_layout.tsx      guard: no circle -> circle-setup, else tabs; push registration; realtime
    (main)/circle-setup     create a circle or join with a 6-char invite code
    (main)/(tabs)/home      shared reading, circle activity, group question, encouragement, prayer
    (main)/bible            reader: translations, chapter nav, reference search, highlights, bookmarks,
                            private notes, circle reflections per verse, "mark today read"
    (main)/(tabs)/study     Study: Plans | Bible (search, book grid), profile sheet; plan data in lib/plans.ts
    (main)/(tabs)/plan      plan detail (a tab route so the bar stays up with Study lit; AppTabBar has no button for it)
    (main)/reader           Study reader: KJV, WEB or ASV, tap verses to highlight/note/share/copy. Reading finishes it (lib/passage-progress.ts); the time spent gives mixed seeds (lib/reading-minutes.ts)
    (main)/session          guided session (`/session?id=pray`): every Today goal and Daily quest opens one; no tab bar
    (main)/reflect          modal: answer the day's question or reflect on a verse (private/circle)
    (main)/prayer           modal: new prayer request
    (main)/verse-reflections modal: circle reflections on one verse
    (main)/profile          opened from the avatar on Home: invite code, notification prefs, sign out
    (main)/edit-profile     modal: display name + profile picture (Supabase Storage `avatars` bucket)
  services/                 all Supabase calls (one file per domain)
  hooks/queries.ts          React Query hooks + query keys; screens only use these
  lib/study-day.ts          "which day is it", progress maths
  lib/session-*.ts          guided sessions: scripts (validated, scripture by ref into the KJV), pure engine, per-day state
                            (done, Resume, unsent), store; session-events.ts wires a finish into Today, Quests and Study;
                            hooks/use-session-sync.ts sends it (same pattern as Today). Scripts: data/sessions/scripts.json
  lib/reading-state.ts      Study tab rules (pure): plans, readings, highlights, notes, outbox; reading-store.ts saves them,
                            hooks/use-reading-sync.ts sends them (same pattern as Today)
  data/{kjv,web,asv}/       the bundled translations, one file per book (scripts/gen-kjv.mjs, gen-translations.mjs); lib/bible-text.ts
                            reads them, lib/reader-prefs.ts holds the choice
  constants/books.ts        66 books, reference parsing, chapter navigation
  types/db.ts               row types mirroring the SQL schema

supabase/
  migrations/               schema, RLS, triggers, RPCs (create_circle, join_circle, start_study…)
  seed.sql                  study content (Faith Over Fear, Abide) — add new journeys here
  functions/push            activity row -> Expo push (respects prefs + quiet hours)
  functions/daily-reminder  hourly cron; one reminder/day at the user's chosen local hour
  setup-notifications.sql   one-time trigger + cron wiring (fill in secrets, don't commit)
```

**How "alive" works:** every meaningful action (finished reading, shared reflection, prayer request,
encouragement, joined, milestone) is written to `activity` by a database trigger. The app listens to that
one table over Supabase Realtime, and the `push` function turns the same rows into notifications.

**Bible text:** the King James Version, the World English Bible and the American Standard Version are public domain and bundled
in the app (`data/`), so reading and search work offline. WEB and ASV come from eBible.org and carry the KJV's verse numbers; a
verse they leave out is `''`. Pasture and session verses are always KJV. A licensed translation (ESV, NIV) would be fetched in
`services/bibleAPI.ts`.

**Guided sessions** (spec: `docs/specs/guided-sessions.md`): a Today goal or a daily quest opens `/session?id=<id>` with ids
`read pray love q0 q1 q2 q3 qc`. A script is a list of typed steps (`cards pick multi hold fill confirm`); the loader is a
`ScriptSource`, so a remote content table can replace the bundled JSON later. Finishing is idempotent per user, session and
local day: `complete_guided_session` (SQL) inserts the completion once, gives 1 mixed seed for the pasture (docs/specs/pasture-gifts.md) (the three goal
sessions share the `daily_goal_completions` row and ledger ref with `complete_daily_goal`, so either path pays once), counts the
day toward the streak and, for a prayer, posts "praying for you" to the Circle. Resume points live per session and day on the
device and in `guided_session_progress`, and end at local midnight. `read` also finishes the Study plan day (and finishing
the day's passage in the reader finishes `read`). Sound and haptics are no-op `feedback()` calls in `lib/session-feedback.ts`.

**Custom sheep:** `apps/mobile/assets/rive/sheep.riv` is the one Rive sheep (artboard `Sheep` 400x480: 80 units of headroom
for tall hats). ViewModel `Sheep`: number `mood` (0-13), enums `hat`, `glasses`, `neck`, boolean `lashes` (lashes + the
shorter girl proportions) and colour properties `tint_<hex>` (wool, swirls, face, ear and leg tones, cheeks), which
`lib/sheepLook.ts` fills from `profiles.sheep_look` (`supabase/sheep_look.sql`, run by hand). What it may wear is owned: `docs/specs/pasture-clothes.md`. Accessories ride the Head and
Body bones; lashes are derived from each eye pose, so they follow blink, wink, look and every mood. The source pipeline
is `rive/sheep/` (accessory art, placement table, build patch) over the `biblemates-sheep-vm` project; contact sheets are in
`rive/checks/`. The file is 1.9 MB (target 600 KB not met: the size is the keyed face geometry of 14 moods, not images).
Static art (web, reduce-motion) draws `SheepAvatar` from the same look.

**Scripture chat (`apps/server`):** Fastify + Socket.IO (runs on your laptop in dev; any container host in production, see below).
The whole ASV is chunked (3–5 verses), embedded with OpenAI `text-embedding-3-small` and stored in
`scripture_chunks` (pgvector). `POST /search` runs the hybrid `search_scripture` function (semantic +
full-text, Reciprocal Rank Fusion) and falls back to keyword-only search if embedding takes over 10s.
Moods and request/response schemas live in `packages/shared/src/scripture.ts`. Supabase migrations own
the schema; Drizzle is only a typed query layer (`db:pull`). Secrets stay in `apps/server/.env`.

```sh
pnpm --filter @biblemates/server ingest         # embed the Bible (resumable, ~45 min cold)
pnpm --filter @biblemates/server run search "anxiety"
pnpm --filter @biblemates/server dev            # API on :3000, prints EXPO_PUBLIC_SERVER_URL for your phone
pnpm --filter @biblemates/server db:pull        # regenerate Drizzle types after a migration
```

**Deploying the chat server.** Host-agnostic: any container host (Fly, Railway, Render…) can run
`apps/server/Dockerfile`. Build from the repo root and set the env vars as host secrets (never bake `.env` into the image):

```sh
docker build -f apps/server/Dockerfile -t biblemates-server .
docker run --env-file apps/server/.env -p 3000:3000 biblemates-server
curl localhost:3000/health   # → {"ok":true,"translation":"asv"}
```

| Env var                     | Required | Notes                                                               |
| --------------------------- | -------- | ------------------------------------------------------------------- |
| `SUPABASE_URL`              | yes      | Project URL                                                         |
| `SUPABASE_SERVICE_ROLE_KEY` | yes      | Server-only; never ship to the app                                  |
| `OPENAI_API_KEY`            | yes      | Embeddings for search                                               |
| `ANTHROPIC_API_KEY`         | for chat | Needed for `/ask` and the socket; boots without it                  |
| `DATABASE_URL`              | yes      | Supabase session pooler (IPv4); the server exits at boot without it |
| `PORT`                      | no       | Hosts inject it; default 3000                                       |

Point the host's health check at `GET /health`. For production builds, set the app's
`EXPO_PUBLIC_SERVER_URL` to the deployed HTTPS origin (e.g. `https://biblemates-server.example.com`, no trailing
slash; Socket.IO uses the same URL) in the EAS build env, since the `http://<LAN IP>:3000` value is for local dev only.

## Setup

1. **Database**
   ```sh
   brew install supabase/tap/supabase
   supabase login && supabase link --project-ref <project-ref>
   supabase db push --include-seed
   ```
2. **Push notifications**
   ```sh
   supabase secrets set FUNCTION_SECRET=$(openssl rand -hex 32)
   supabase functions deploy push --no-verify-jwt
   supabase functions deploy daily-reminder --no-verify-jwt
   ```
   Then paste `supabase/setup-notifications.sql` into the SQL editor with your project ref + secret filled in.
3. **App env** — copy `apps/mobile/.env.example` to `.env.local` for local dev.

## Paywall source (`superwall/`)

The Superwall paywall (`superwall/paywalls/pro`) is a standalone project with its own
`package.json` (not part of the root workspace). It is pushed from a developer machine, not CI:

```sh
cd superwall && pnpm install
pnpm typecheck   # tsc
pnpm dev         # superwall dev: live studio preview
pnpm push        # superwall push: new version in Superwall, production untouched
pnpm ship        # superwall publish: push and promote to production
```

Needs `superwall login` first. `superwall.lock` binds the paywall to its dashboard entry; commit it.

## Shipping to TestFlight

Full runbook (env vars, RevenueCat/Superwall/App Store Connect order, server deploy, sandbox test): [docs/release.md](docs/release.md).

```sh
cd apps/mobile
# one time: make the env vars available to cloud builds (.env.local is not uploaded)
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value <url> --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <key> --visibility plaintext

eas build -p ios --profile production      # creates certs + push key on first run
eas submit -p ios --latest                 # uploads to App Store Connect -> TestFlight
```

Push notifications only work on a physical device in a real build (not Expo Go / the simulator).
Build numbers auto-increment (`eas.json` → `appVersionSource: remote`).
