# Push check: 5 minutes, two phones

Two phones with the app from TestFlight or the App Store (a simulator has no push), signed in as two people of one circle: **A** sends,
**B** receives.

1. **B:** Circle tab, menu, Settings, **Notifications**. "This phone" says **On**.
   - **Off in iPhone Settings**: the button opens them. **Off**: "Turn on" asks.
   - **Not connected**: the phone may show notifications, but the server does not have its token. "Try again", with a connection.
2. **B:** quiet hours are off, or it is not that time. "Circle activity" and "Encouragement" are on. Close the app.
3. **A:** Circle tab, tap B while B is asleep: "Nudge sent". **B:** "{A} nudged you. Your fire is waiting." It opens Today.
   Somebody whose flame burns already cannot be nudged, and each friend only once a day.
4. **A:** Today, Pray for a friend, B, Healing. **B:** "{A} prayed for you today: Healing." It opens the Circle tab, where "Today in your
   circle" says it too. Once per friend and day.
5. **A:** the prayer was A's first of the day, so B also gets "{A} lit their flame today." When B's flame burned before, both get "Everyone
   is in. Your circle's fire is burning." instead.

At most three "lit" pushes for each circle and day, and three nudges for each person and day.

## Where did it stop?

Read only. Paste into the Supabase SQL editor, or `npx supabase@latest db query --remote --read-only "<sql>"`. Go down the list; the first
step that is empty is where it stopped.

**1. Did the phone register?** No row for B: step 1 above.

```sql
select p.display_name, t.platform, t.updated_at, n.timezone, n.quiet_start, n.quiet_end, n.circle_activity, n.encouragements
from circle_members m
join profiles p on p.id = m.user_id
left join push_tokens t on t.user_id = m.user_id
left join notification_prefs n on n.user_id = m.user_id
where m.circle_id = (select circle_id from circle_members m2 join profiles q on q.id = m2.user_id where q.display_name = 'NAME OF B' limit 1);
```

**2. Did it reach the database?** No row: the other phone did not send it, or it was not the first of the day. `quiet` is not pushed.

```sql
select id, kind, meta, created_at from activity
where kind in ('nudge', 'lit', 'all_in', 'encouraged') order by created_at desc limit 20;
```

`lit` and `all_in` carry noon of their day, on purpose: the circle can read the row, and when somebody studied is theirs.

**3. Did the server call the function?** Kept for a few hours.

```sql
select created, status_code, timed_out, error_msg, left(content, 80) as answer from net._http_response order by created desc limit 20;
```

| Answer                      | Means                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------- |
| no row at all               | `trg_notify_activity` is missing: run `supabase/setup-notifications.sql`              |
| 401                         | the secret in `notify_activity` is not `FUNCTION_SECRET`                              |
| `ignored`                   | news without a push                                                                   |
| `all muted`                 | quiet hours, a switch that is off, or the day's three nudges                          |
| `no phone`                  | nobody with a token: step 1                                                           |
| `{"sent":1,"refused":0}`    | Expo took it: step 4                                                                  |
| `failed: …`, or `refused` 1 | the reason is in step 4, or in the function's log (Dashboard, Edge Functions, `push`) |

**4. What did Expo and Apple say?** Receipts are read every hour, so `checked_at` is filled within about an hour and a quarter.

```sql
select created_at, kind, error, ticket is not null as taken_by_expo, checked_at from push_log order by created_at desc limit 20;
```

| `error`                             | Means                                                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------------------- |
| empty, and `checked_at` is filled   | Apple took it. Look at the phone: Focus, or the app's own notification settings                    |
| `InvalidCredentials`                | no APNs key in EAS, or one that was revoked: see below                                             |
| `DeviceNotRegistered`               | the app was removed or its permission taken back. The token is gone; opening the app makes another |
| `PUSH_TOO_MANY_EXPERIENCE_IDS`      | a token from another Expo project is in `push_tokens`                                              |
| `MessageRateExceeded`, `no receipt` | try again later                                                                                    |

## The build and the key

- **The APNs key:** [expo.dev](https://expo.dev), project biblemates, **Credentials**, iOS, `com.gabeinf.Biblemates`: "Push Key" has a
  key id. Or `cd apps/mobile && npx eas-cli@latest credentials -p ios`, production: "Push Notifications Key". Without one, choose "Set up
  a new key"; no new build is needed. The same key id is active in Apple's developer account, under Keys.
- **The entitlement:** `Biblemates.entitlements` says `development`; signing for the store turns it into `production`. Look inside a
  build: unzip the `.ipa`, then `codesign -d --entitlements - Payload/Biblemates.app`.
- **The project id** comes from `app.json` (`extra.eas.projectId`) and is in the build's own `app.config`.
