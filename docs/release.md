# What a release stands on

Accounts, keys, stores, server and database. The order of a build, inviting testers and testing a purchase: [testflight.md](testflight.md).
`supabase` below is `npx supabase@latest`, linked once with `npx supabase@latest login` and `npx supabase@latest link --project-ref <project-ref>`.

## 1. Environment variables

Every variable the code reads, and where each one is set. `EXPO_PUBLIC_*` values are inlined into the app bundle at build time, so they must be set in the EAS `production` environment (a local `.env.local` is never uploaded) and are visible to anyone with the app. Never put a secret in one.

| Variable                                                | Used by                              | Set in                                                   | Notes                                                                                        |
| ------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`                              | app                                  | EAS env (`production`), `apps/mobile/.env.local` for dev | Project URL                                                                                  |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                  | app                                  | EAS env, `.env.local`                                    | Publishable (anon) key, never the service-role key                                           |
| `EXPO_PUBLIC_SERVER_URL`                                | app                                  | EAS env, `.env.local`                                    | Deployed HTTPS origin of the chat server, no trailing slash. Dev uses `http://<LAN IP>:3000` |
| `EXPO_PUBLIC_REVENUECAT_API_KEY`                        | app                                  | EAS env, `.env.local`                                    | RevenueCat **iOS public** SDK key (`appl_…`). Without it the app is open to all              |
| `EXPO_PUBLIC_PRIVACY_URL`                               | app                                  | EAS env, `.env.local`                                    | Required: our own policy. Settings, sign-up and the paywall link to it                       |
| `EXPO_PUBLIC_TERMS_URL`                                 | app                                  | EAS env, `.env.local`                                    | Optional; defaults to Apple's standard EULA                                                  |
| `EXPO_PUBLIC_SENTRY_DSN`                                | app                                  | EAS env, `.env.local`                                    | Sentry DSN (it is public). Without it there are no crash reports; the build guard only warns |
| `SUPABASE_URL`                                          | chat server                          | Host secrets, `apps/server/.env`                         |                                                                                              |
| `SUPABASE_SERVICE_ROLE_KEY`                             | chat server                          | Host secrets, `apps/server/.env`                         | Server-only secret                                                                           |
| `OPENAI_API_KEY`                                        | chat server, `ingest`                | Host secrets, `apps/server/.env`                         | Embeddings for scripture search                                                              |
| `ANTHROPIC_API_KEY`                                     | chat server                          | Host secrets, `apps/server/.env`                         | Needed for `/ask` and the socket; the server boots without it                                |
| `DATABASE_URL`                                          | chat server, `db:pull`               | Host secrets, `apps/server/.env`                         | Supabase session pooler (IPv4). The server exits at boot without it                          |
| `PORT`                                                  | chat server                          | Injected by the host                                     | Defaults to 3000                                                                             |
| `FUNCTION_SECRET`                                       | `push`, `daily-reminder` functions   | `npx supabase@latest secrets set`                        | Same value goes into `supabase/setup-notifications.sql` (section 5)                          |
| `REVENUECAT_WEBHOOK_AUTH`                               | `revenuecat` function                | `npx supabase@latest secrets set`                        | Same value goes into RevenueCat's webhook "Authorization header" (section 2)                 |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (functions) | all edge functions                   | Supplied by Supabase                                     | Nothing to set                                                                               |
| `MERGE_BOT_TOKEN`                                       | CI (`steward.yml`, `guidelines.yml`) | GitHub repo secret                                       | Not part of a release; auto-merge only                                                       |

The Superwall SDK keys (iOS and Android) are public and live in `apps/mobile/src/lib/superwall.tsx`, not in env.

Set the EAS values once (repeat `eas env:update` when a value changes):

```sh
cd apps/mobile
for v in SUPABASE_URL SUPABASE_PUBLISHABLE_KEY SERVER_URL REVENUECAT_API_KEY PRIVACY_URL; do
  eas env:create --environment production --name EXPO_PUBLIC_$v --value <value> --visibility plaintext
done
eas env:list --environment production   # confirm all five are there
```

Funnel events reach Superwall as `funnel_*` placements (`funnel_onboarding_completed`, `funnel_first_lesson_completed`, `funnel_paywall_shown`, `funnel_day_7_completed`). Read them in Superwall analytics; never attach a campaign to one, or it would present a paywall.

## 2. Store and purchase setup (order matters)

Each step needs an id from the one before it.

1. **App Store Connect:** create the app (bundle id `com.gabeinf.Biblemates`), then verify the US subscription group against `superwall/paywalls/pro/config.ts`. Individual Annual (`com.gabeinf.biblemates.pro.annual`, $95.99/year) and Family (`com.gabeinf.biblemates.pro.family.annual`, $119.99/year with Apple Family Sharing) offer seven days free to eligible subscribers. Monthly (`com.gabeinf.biblemates.pro.monthly`, $13.99/month) has no trial. Fill in the privacy policy URL, which must match `EXPO_PUBLIC_PRIVACY_URL`.
2. **App Store Connect → Users and Access → Integrations:** create an In-App Purchase key (for RevenueCat) and an App Store Connect API key (for RevenueCat's product import).
3. **RevenueCat:** add an iOS app with the same bundle id and upload the keys. Import all three products. Create the entitlement `pro` and attach all three products. Create an offering, make it **Current**, and add all three products as packages (the app buys by product id and does not read it; RevenueCat's own tools do). Copy the **public iOS SDK key** into `EXPO_PUBLIC_REVENUECAT_API_KEY`.
4. **RevenueCat webhook:** generate a long random string, then `npx supabase@latest secrets set REVENUECAT_WEBHOOK_AUTH=<string>`. The function itself goes out with the others, after the database (section 5). In RevenueCat → Integrations → Webhooks add `https://<project-ref>.supabase.co/functions/v1/revenuecat` with the same string as the Authorization header. Once the function is out, send a test event; it must answer `200`.
5. **Superwall products:** Superwall → Products. All three ids must be there, each with the entitlement `pro`. If one is missing, add it with the same id as in App Store Connect.
6. **Superwall paywall:** from a developer machine, `cd superwall && pnpm install --ignore-workspace && pnpm exec superwall login`, then `pnpm ship`. It pushes `superwall/paywalls/pro` and makes it the live version of "Biblemates Pro" (paywall 294951).
For sandbox testing, use an iOS development build with a signed-in non-subscriber. The existing ProGate opens the animated intro inside Superwall. Confirm the first tap opens plans without a purchase sheet. Check both eligible and returning accounts, all three prices, cancellation, dismissal and retry, purchase, restore and Family Sharing. Verify that RevenueCat grants `pro` and the gate opens.

7. **Superwall campaign:** one is all there is. Campaigns → New campaign → Add placement `pro_gate` (exactly this name) → Audience: everyone, with no filter, no limit and no holdout → Paywall "Biblemates Pro" at 100% → make sure the campaign is not paused. Whoever the campaign shows nothing cannot buy, and so cannot get in: they see "We could not reach the store. Try again." The app itself only asks for people without a subscription.

   Take the old placements (`onboarding_completed` and any other) out of the campaigns; the app no longer asks for them.

**Can it be closed?** Yes. Its close button leads back to the page before the app, with "See plans", restore, help, log out and delete account; it never leads into the app. There is no switch for it in the dashboard: the button is in `superwall/paywalls/pro/app/layout.tsx`. To take it away, change that file and `pnpm ship`. Keep it: without it nobody could log out or delete their account, which Apple requires. "Feature gating" changes nothing here; only the subscription opens the app.

### Give Pro

Without a purchase, to a reviewer or a friend: RevenueCat → Customers → the user's id → Entitlements → Grant `pro`, with an end or for good. The app opens within half a minute. A gift and a purchase stand beside each other; neither ends the other. App Review needs this too, or a note that the test purchase is free.

## 3. Deploy the chat server

Any container host works. Build from the repo root; set the server variables from section 1 as host secrets (never bake `.env` into the image):

```sh
docker build -f apps/server/Dockerfile -t biblemates-server .
docker run --env-file apps/server/.env -p 3000:3000 biblemates-server   # local smoke test
curl https://<server-origin>/health                                      # → {"ok":true,"translation":"asv"}
```

Point the host's health check at `GET /health`. Put the HTTPS origin into `EXPO_PUBLIC_SERVER_URL` **before** building the app.

First deploy only: embed the Bible once with `pnpm --filter @biblemates/server ingest` (resumable, about 45 minutes) and confirm `pnpm --filter @biblemates/server run search "anxiety"` returns verses.

## 4. Database

```sh
npx supabase@latest db push --remote --include-seed   # without --remote it goes to a local database and says nothing
```

Run this again whenever `supabase/migrations/` changes, before shipping the app build that needs it.

### What the app is told without a new build

`app_config` has one row. Edit it in Supabase → Table Editor → `app_config`; phones pick it up the next time they look.

- `install_url`: where someone without the app gets it (the TestFlight public link, later the App Store page). It goes into every invite. Empty: invites carry only the code.
- `help_email`: where "Get help" writes to. Empty: "Get help" is hidden.

### Password reset emails

The app asks for the 6-digit code, so the email must show it. In Supabase → Authentication:

1. **Emails → Templates → Reset password:** put `{{ .Token }}` in the text, for example `Your Biblemates code is {{ .Token }}. It works for one hour.`, and leave the link out.
2. **Sign In / Providers → Email:** "Email OTP length" is 6.
3. **Emails → SMTP settings:** use your own SMTP server. The built-in one sends a few emails an hour, and only to members of the Supabase project.

## 5. Functions and push notifications

```sh
npx supabase@latest secrets set FUNCTION_SECRET=$(openssl rand -hex 32)   # note the value, you need it below
npx supabase@latest functions deploy push --no-verify-jwt
npx supabase@latest functions deploy daily-reminder --no-verify-jwt
npx supabase@latest functions deploy revenuecat --no-verify-jwt   # purchases: until then gifts and moved subscriptions are not heard
```

Then open `supabase/setup-notifications.sql` in the Supabase SQL editor, replace `<PROJECT_REF>` and `<FUNCTION_SECRET>`, and run it once (it is safe to re-run). Do not commit the filled-in copy.

Each push is an `activity` row written by a database trigger; the words, and what each one opens, are in `supabase/functions/_shared/words.ts`. `daily-reminder` also reads every hour what became of the pushes (`push_log`).

**No push arrives?** [push-check.md](push-check.md): two phones, and the SQL that shows where it stopped.

**Push checklist (do this once per Supabase project, and after any change to `push`):**

1. `npx supabase@latest secrets list` shows `FUNCTION_SECRET`.
2. `npx supabase@latest functions deploy push --no-verify-jwt` and `npx supabase@latest functions deploy daily-reminder --no-verify-jwt` ran after the latest merge.
3. In the SQL editor, `select tgname from pg_trigger where tgname = 'trg_notify_activity'` returns a row, and `select prosrc from pg_proc where proname = 'notify_activity'` contains the real project URL and the real secret (not `<PROJECT_REF>` or `<FUNCTION_SECRET>`).
4. Sign in on a physical device (simulators get no token), say Yes to the push prompt, then `select count(*) from push_tokens` is above 0.
5. From a second account in the same circle, send a nudge to that device, then `select status_code from net._http_response order by created desc limit 3` shows 200, and the push lands on the device and opens Today.

## 6. The native project

**Native config lives in `apps/mobile/ios/`, not `app.json`.** `ios/` is committed, so EAS treats the project as bare: the `ios` fields and plugins in `app.json` are **not** applied at build time. The Xcode project, `Info.plist` and `Biblemates.entitlements` are the source of truth. Keep them in step by hand (bundle id `com.gabeinf.Biblemates`, team `YTL4NC2WW9`, version, build number, scheme `biblemates`, Sign in with Apple, push). Do not delete `ios/`.

`aps-environment` is `development` in the entitlements file on purpose: Xcode re-signs an App Store or TestFlight archive with the distribution provisioning profile, which sets it to `production`. Do not change it by hand.

### Versions

- The marketing version is `1.0.0`. To bump it, change **all three**: `version` in `apps/mobile/app.json`, `CFBundleShortVersionString` in `apps/mobile/ios/Biblemates/Info.plist`, and both `MARKETING_VERSION` lines in `apps/mobile/ios/Biblemates.xcodeproj/project.pbxproj`.
- The build number is owned by EAS (`appVersionSource: remote` plus `autoIncrement` on the `production` profile): every production build gets the next number automatically. Never edit `buildNumber`, `CFBundleVersion` or `CURRENT_PROJECT_VERSION` for a release.
- App Store Connect rejects a build whose version/build pair it has already seen, so a new submission of the same version only needs a new build.

### Build guard

`scripts/check-release-env.mjs` runs as the `eas-build-post-install` script on the EAS build server. With `EAS_BUILD_PROFILE=production` it fails the build, before anything compiles, unless:

- `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SERVER_URL` are `https://` and not localhost, `127.*`, `10.*`, `192.168.*`, `172.16-31.*` or `*.local`;
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is set;
- `EXPO_PUBLIC_REVENUECAT_API_KEY` starts with `appl_`;
- `EXPO_PUBLIC_PRIVACY_URL` is `https://`.

It only warns when `EXPO_PUBLIC_SENTRY_DSN` is missing.

It prints variable names only, never values. Other profiles are not checked. To dry-run it locally: `EAS_BUILD_PROFILE=production node scripts/check-release-env.mjs` from the repo root (it will list whatever your shell is missing).

### Sending it

`submit.production.ios` in `eas.json` deliberately has no `ascAppId`: it is the numeric Apple ID of the app record, which only exists after the app is created in App Store Connect (section 2, step 1), and we do not guess it. Without it, `eas submit` asks once (and can look it up via your App Store Connect login). To make it non-interactive, copy it from App Store Connect → My Apps → Biblemates → App Information → **Apple ID**, then add `"ascAppId": "<that number>"` next to `appleTeamId` in `eas.json`.

The App Store release is "Submit for review" on a build that TestFlight has, no new binary.
