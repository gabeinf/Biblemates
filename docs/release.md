# Release runbook: TestFlight and production

Run the sections in order the first time. After that, a release is only section 7 (plus 3 when the server changed).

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
| `FUNCTION_SECRET`                                       | `push`, `daily-reminder` functions   | `supabase secrets set`                                   | Same value goes into `supabase/setup-notifications.sql` (section 5)                          |
| `REVENUECAT_WEBHOOK_AUTH`                               | `revenuecat` function                | `supabase secrets set`                                   | Same value goes into RevenueCat's webhook "Authorization header" (section 2)                 |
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

1. **App Store Connect:** create the app (bundle id `com.gabeinf.Biblemates`), then a subscription group with two auto-renewing products: `com.gabeinf.biblemates.pro.annual` and `com.gabeinf.biblemates.pro.monthly` (these ids are in `superwall/paywalls/pro/config.ts`). Add the intro offer (trial) to the product that should carry it. Fill in the privacy policy URL, which must match `EXPO_PUBLIC_PRIVACY_URL`.
2. **App Store Connect → Users and Access → Integrations:** create an In-App Purchase key (for RevenueCat) and an App Store Connect API key (for RevenueCat's product import).
3. **RevenueCat:** add an iOS app with the same bundle id and upload the keys. Import both products. Create the entitlement `pro` and attach both products. Create an offering, make it **Current**, and add both products as packages (the app buys by product id and does not read it; RevenueCat's own tools do). Copy the **public iOS SDK key** into `EXPO_PUBLIC_REVENUECAT_API_KEY`.
4. **RevenueCat webhook:** generate a long random string, then `supabase secrets set REVENUECAT_WEBHOOK_AUTH=<string>` and `supabase functions deploy revenuecat --no-verify-jwt` (right after `supabase db push`: it needs the functions of migration `20261227163000`, and until it is deployed gifts and moved subscriptions are not heard). In RevenueCat → Integrations → Webhooks add `https://<project-ref>.supabase.co/functions/v1/revenuecat` with the same string as the Authorization header. Send a test event; the function must answer `200`.
5. **Superwall products:** Superwall → Products. Both ids must be there, each with the entitlement `pro`. If one is missing, add it with the same id as in App Store Connect.
6. **Superwall paywall:** from a developer machine, `cd superwall && pnpm install --ignore-workspace && pnpm exec superwall login`, then `pnpm ship`. It pushes `superwall/paywalls/pro` and makes it the live version of "Biblemates Pro".
7. **Superwall campaign:** one is all there is. Campaigns → New campaign → Add placement `pro_gate` (exactly this name) → Audience: everyone, with no filter, no limit and no holdout → Paywall "Biblemates Pro" at 100% → make sure the campaign is not paused. Whoever the campaign shows nothing cannot buy, and so cannot get in: they see "We could not reach the store. Try again." The app itself only asks for people without a subscription.

   Take the old placements (`onboarding_completed` and any other) out of the campaigns; the app no longer asks for them.

**Can it be closed?** Yes. Its close button leads back to the page before the app, with "See plans", restore, help, log out and delete account; it never leads into the app. There is no switch for it in the dashboard: the button is in `superwall/paywalls/pro/app/layout.tsx`. To take it away, change that file and `pnpm ship`. Keep it: without it nobody could log out or delete their account, which Apple requires. "Feature gating" changes nothing here; only the subscription opens the app.

**Give someone Pro without a purchase** (a reviewer, a friend): RevenueCat → Customers → the user's id → Entitlements → Grant `pro`, with an end or for good. The app opens within half a minute. A gift and a purchase stand beside each other; neither ends the other. App Review needs this too, or a note that the test purchase is free.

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
supabase login && supabase link --project-ref <project-ref>
supabase db push --include-seed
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

## 5. Push notifications

```sh
supabase secrets set FUNCTION_SECRET=$(openssl rand -hex 32)   # note the value, you need it below
supabase functions deploy push --no-verify-jwt
supabase functions deploy daily-reminder --no-verify-jwt
```

Then open `supabase/setup-notifications.sql` in the Supabase SQL editor, replace `<PROJECT_REF>` and `<FUNCTION_SECRET>`, and run it once (it is safe to re-run). Do not commit the filled-in copy.

Pushes sent: a member joins your circle, a member finishes a reading plan, you get a nudge (at most 3 nudge pushes per person per local day; the 4th is stored, not pushed). All open the Circle tab. Nothing needs the webhook beyond the `activity` trigger above: the new events are `activity` rows written by database triggers.

**Push checklist (do this once per Supabase project, and after any change to `push`):**

1. `supabase secrets list` shows `FUNCTION_SECRET`.
2. `supabase functions deploy push --no-verify-jwt` and `supabase functions deploy daily-reminder --no-verify-jwt` ran after the latest merge.
3. In the SQL editor, `select tgname from pg_trigger where tgname = 'trg_notify_activity'` returns a row, and `select prosrc from pg_proc where proname = 'notify_activity'` contains the real project URL and the real secret (not `<PROJECT_REF>` or `<FUNCTION_SECRET>`).
4. Sign in on a physical device (simulators get no token), say Yes to the push prompt, then `select count(*) from push_tokens` is above 0.
5. From a second account in the same circle, send a nudge to that device, then `select status_code from net._http_response order by created desc limit 3` shows 200, and the push lands on the device and opens Circle.

## 6. Pre-flight

- All five EAS variables exist (`eas env:list --environment production`). The build guard (section 7) fails the build if one is missing or a dev value.
- `GET /health` on the deployed server returns `ok`.
- `pnpm verify` is green on the commit you are shipping.
- The version is right (see "Versions" in section 7); the build number is incremented by EAS.

## 7. Build and submit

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

### Commands

```sh
cd apps/mobile
eas whoami || eas login                    # must be the account that owns the project (owner: gabeinf)
eas env:list --environment production      # all five variables from section 1 must be listed
eas build -p ios --profile production      # first run creates certs and the push key
eas submit -p ios --latest                 # uploads the newest build to App Store Connect → TestFlight
# or a specific build: eas submit -p ios --id <build-id>
```

`submit.production.ios` in `eas.json` deliberately has no `ascAppId`: it is the numeric Apple ID of the app record, which only exists after the app is created in App Store Connect (section 2, step 1), and we do not guess it. Without it, `eas submit` asks once (and can look it up via your App Store Connect login). To make it non-interactive, copy it from App Store Connect → My Apps → Biblemates → App Information → **Apple ID**, then add `"ascAppId": "<that number>"` next to `appleTeamId` in `eas.json`.

When processing finishes, add the build to an internal TestFlight group. Production release is then "Submit for review" on that same build in App Store Connect (no new binary).

## 8. Sandbox purchase test

Push notifications and purchases only work on a physical device in a real build (not Expo Go or the simulator).

Everyone needs a subscription to get in, testers too. In TestFlight it is free: a tester buys with their own Apple Account, and Apple runs it in the sandbox, so nobody is charged. Whatever the plan, it renews once a day, up to 6 times within a week, and then ends by itself. The row in `public.subscriptions` has `sandbox = true`.

**One tester, start to finish**

1. **Get in.** Install the TestFlight build, sign up, finish onboarding. "Your pasture is ready." appears and the paywall opens over it. Close it: you are back on that page, not in the app.
2. **Buy.** See plans → Yearly → Start 7-day free trial → confirm in Apple's sheet. The app opens at once. In RevenueCat, with "Sandbox data" on, the customer has the entitlement `pro`; `select active, sandbox, expires_at from subscriptions where user_id = '<id>'` gives `true, true`, and the chat answers.
3. **Restore.** Delete the app, install it again, log in to the same account: it opens. If not, Restore purchases on the page.
4. **End it.** Settings → Manage → Cancel. It stays active until the current day is over. The next time the app is opened the page says "Your test subscription has ended. Start it again, it is free while testing." Without cancelling the same happens after about a week. Buy again: farm, streak and circle are as they were.
5. **No trial the second time.** The store gives one trial per person, so after that the paywall has no trial words. For a fresh start use a Sandbox Apple Account: App Store Connect → Users and Access → Sandbox → create one; on the phone Settings → Developer → Sandbox Apple Account → sign in. Its purchase history can be cleared in the same place in App Store Connect.
6. **No connection.** Flight mode, open the app again: whoever had Pro is in.
7. Trigger a push (a circle activity from a second account) and confirm it arrives.

RevenueCat → Integrations → Webhooks must send sandbox events too ("Environment": production and sandbox). Without the webhook the app opens, but the chat refuses and the circle waits for nobody.

If a step fails, the usual causes are: "We could not reach the store. Try again." on the page (no campaign on `pro_gate`, or it is paused, limited or filtered; the paywall not shipped); "We could not reach the store." on the paywall (the products are not in App Store Connect with these ids, or the Paid Apps Agreement is not signed); the purchase fails at once (the RevenueCat key is not in the EAS build, or RevenueCat has no such product); entitlement not applied (webhook secret mismatch, check the `revenuecat` function logs for 401); no push (`setup-notifications.sql` not run, or `FUNCTION_SECRET` differs between the secret and the SQL).
