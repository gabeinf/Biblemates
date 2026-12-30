# Onboarding spec

What "done" means for each onboarding screen. Thirteen screens (ten on the join path), **value before sign-up**: a sheep
talks you through one real verse, you make a sheep of your own, you start or join a circle, and only then does anything ask
for an account. Then the app asks for a subscription: everyone needs one (see "Subscription").
Visual reference: the design lab's second phone (https://claude.ai/artifact/1QhDtMkgmgBhZ2pY34ReR9). The screens use the
live Rive sheep (`LambView`) and the real creator (`SheepCreator`). Copy in quotes is final unless it
does not fit.

## Flow at a glance

```
1 peek ─┬─ "I already have an account" ─────────────→ /sign-in (existing)
        └─ "Hi, Woolly!" → 2 sneak peek → 3 read → 4 blanks → 5 say it back → 6 lesson done → 7 make your sheep
                                                                                              │
                                                                                      8 circle fork
                                          ┌─── "Start a circle" ───────────────────────┴─── "Join with a code" ───┐
                                 9 name your circle                                                       11 join with a code
                                 10 invite friends (contacts)                                                      │
                                          └──────────────→ 12 save your progress (sign up / log in) ←──────────────┘
                                                 create │                                           join │
                                       13 send your invites ─────────→ the page before the app ←─────────┘ → /today
```

- Create path: 1 to 8, 9, 10, 12, 13. Join path: 1 to 8, 11, 12.
- Logging in to an existing account (12) skips the draft write; with a subscription they are in at once.
- `nextStep` / `prevStep` in `lib/onboarding-flow.ts` are the single source of the order; the fork (8) sets `path`.

## Shared rules (apply to every screen)

- **Route:** step `N` lives at `apps/mobile/src/app/(auth)/onboarding/<N>.tsx` → `/onboarding/<N>`.
- **Full-screen, no global chrome:** the onboarding layout draws no header and no progress bar. A step draws only its own
  chrome: lessons 3 to 5 a small ✕ and a 3-segment bar; steps 8 to 12 a small round back chevron top-left; steps 1, 2, 6, 7
  and 13 nothing.
- **Layout contract** (`components/onboarding/Screen.tsx`): every step is a safe-area screen with a body that flexes (and scrolls
  when it must) over a footer pinned above the bottom inset: `paddingBottom = max(inset, 16)`, 12 pt above it. The primary
  button is in the footer, never in the scroll content, so it is never clipped. Steps are laid out with flex, not with the lab's
  absolute tops; the lab sets proportions only (`useDesignScale`, `useVScale` shrinks hero art on a short phone). Steps with a text
  field (9, 11, 12, the creator) ride the keyboard (`KeyboardAwareScrollView` + `KeyboardStickyView`, see CLAUDE.md).
- **Sheep:** the Rive sheep with a mood (`SheepMood`). Onboarding uses only the moods the lab uses: peek (9) on step 1 only, idle,
  happy, excited, celebrate, sad, proud, thinking, curious, encouraging, sleepy. Reduce-motion and a failed Rive load show the
  still sheep; every screen works without the animation.
- **Timers:** a screen's timed script (`components/onboarding/useScript.ts`) stops when the screen loses focus.
- **Feedback:** sound and haptics are no-op hook points (`lib/session-feedback.ts`, `haptic`), as in the guided sessions.
- **Colors:** from `theme/onboarding.ts` and the session/study palettes, never hard-coded in a screen.
- **State:** the lesson, the circle's name and the picked friends are held in the in-memory draft (`lib/onboarding-draft.ts`; schema in
  `packages/shared`): `path`, `inviteCode`, `displayName`, `circleName`, `daysPerWeek`, `friends`. Friends (names and phone
  numbers) are never persisted and never sent to a server. The sheep look is saved on the device by `look-store` and written to the
  profile at sign-up.
- **After the account exists** (13) the screen is still under `(auth)`: `lib/onboarding-tail.ts` keeps it reachable for a
  signed-in user until `finishOnboarding` opens the app. The flag is in memory: closed halfway and opened again, the app opens.
- **A11y:** every tappable has an accessible label and a hit area of at least 44pt. Speech is a live region.
- **Screenshots and layout:** `e2e/screens.spec.ts` captures every step as `artifacts/screenshots/onboarding-NN.png` and checks, at
  375x667, 393x852 and 360x640, that each step's primary button is on screen with at least 16 pt under it and nothing over it.
  `src/__tests__/onboarding-layout.test.tsx` checks `max(inset, 16)` at insets 34 and 0.

---

## 1 · Peek

- **Purpose:** the first second speaks to you. The sheep pops up over the hill.
- **Layout:** dawn meadow, "BIBLEMATES" title, the sheep rising from behind the front hill (mood 9, then happy), a speech
  bubble above it, the button at the foot with two small links below.
- **Copy:** "…psst." → "Baa! Over here!" → "I’m Woolly, your little shepherd’s helper. Welcome to Biblemates!"
- **Buttons:** "Hi, Woolly!" (appears with the third line) → 2. A link (always there): "I already have an account" →
  `/sign-in`.
- **Leads to:** a signed-in user goes straight to `/today` (root guard). Onboarding never resumes.

**Acceptance**

- [ ] The three lines play in order and "Hi, Woolly!" is hidden until the third.
- [ ] The account link works from the first moment.
- [ ] No header, no progress bar; nothing cut off on an iPhone SE.
- [ ] Reduce-motion: the sheep is already up, nothing slides.
- [ ] Leaving the screen stops its timers.

## 2 · Sneak peek

- **Purpose:** show the app's value in three cards before asking anything.
- **Layout:** full-bleed sky and meadow (no header, no progress bar): the sheep and a bubble on top, a horizontally swipeable deck (Today’s Path, "Your circle, around one fire",
  "A pasture that grows with you"), page dots, the button.
- **Behaviour:** the sheep comments on each card as it comes into view (curious, happy, excited). On load the deck nudge-bounces
  left (46 px) and, if untouched, once more at about 4 s.
- **Buttons:** "Try one with me" → 3.

**Acceptance**

- [ ] Swiping changes the dots, the sheep’s line and its mood.
- [ ] The nudge plays twice at most and never after the user touched the deck.

## 3 · Lesson 1/3: read

- **Copy:** "Let’s try a tiny lesson together. This is the most famous verse, baa." John 3:16 (KJV) fades in line by line.
  Sheep mood 13, thinking at line 2, proud at the end ("Read it slowly. Ready? Now you try a few words.").
- **Header:** × (back to the sneak peek) and pips 1 of 3.
- **Buttons:** "I read it", enabled after the last line → 4.

**Acceptance**

- [ ] The five lines fade in about 1.25 s apart; the button is off until the fifth.
- [ ] × leaves the lesson.

## 4 · Lesson 2/3: blanks

- **Layout:** the verse with two blanks and three words under it, asked one at a time ("loved", then "believeth").
- **Behaviour:** a wrong word shakes red and the sheep is sad (4); the right one celebrates (3), fills the blank and moves
  on. After both: "Now say it back to Him." Rules and copy live in `lib/onboarding-lesson.ts`.
- **Buttons:** "Next", enabled when both blanks are right → 5.

**Acceptance**

- [ ] A wrong word changes nothing; the first answer is not offered for the second blank.
- [ ] Empty blanks keep their width (non-breaking space); the one being asked is highlighted.

## 5 · Lesson 3/3: say it back

- **Layout:** the first words of the verse and a ring button: hold it for 1.5 s to say it back, out loud or in your heart.
- **Behaviour:** releasing early drains the ring ("Keep holding. I’m right here."). Completing shows "Amen", the sheep is
  proud (8) and the flow moves on by itself after a moment. "Tap instead" and reduce-motion give a one-tap way to finish.

**Acceptance**

- [ ] Hold 1.5 s completes; releasing before that drains it.
- [ ] Ends on "Amen" and goes to 6 without another tap.

## 6 · Lesson done

- **Layout:** meadow, falling leaves (none with reduce-motion), "LESSON DONE!", a "+1" pill (a mixed seed; none while the server is not known to give gifts: `docs/specs/pasture-gifts.md`), the sheep celebrating, a pot
  with the first sprout growing.
- **Data:** writes nothing. The mixed seed is given at sign-up (see 12).
- **Buttons:** "Make my sheep" → 7.

**Acceptance**

- [ ] Coming back to the screen gives nothing more: the seed is given once, at sign-up.

## 7 · Make your sheep

- **Purpose:** make your sheep: it is the face the circle sees (Today, Circle, avatars).
- **Layout:** no header. The full creator (`components/SheepCreator.tsx`): the Rive sheep in its backdrop ring,
  Surprise me and the **Gender** button either side, a name field, then the Wool, Face and Cheeks tabs over a tile panel that
  fills the space down to the footer and scrolls inside it (tiles start at the top; the last row clears the button).
- **Default:** a fresh creator is always **Woolly**: cream wool, tan face, pink cheeks, no accessories, no lashes, and an empty
  name (the player types their own). Never a previous random look.
- **Inputs:** wool (10 colours), face (tan, caramel, cocoa, rose), cheeks (none, pink, coral), gender (boy / girl: lashes, shorter
  proportions, rosy cheeks), sheep name (required, max 14). **Surprise me** randomises only wool, face and cheeks; it never touches
  the name or any accessory. No other option exists here.
- **Moods:** the sheep plays idle, and a happy smile for a moment after a pick. Nothing cycles moods on its own; it is not
  tappable (the .riv would hop or peek); a tap shows a small bubble.
- **Buttons:** "That’s me!" (disabled until there is a name) → 8.
- **Persistence:** the look is saved on the device at once (`lib/look-store.ts`) and written to `profiles.sheep_look` at sign-up.

**Acceptance**

- [ ] Starts as Woolly with an empty name; the preview matches the reference.
- [ ] Only Wool, Face (four skins) and Cheeks are offered; Surprise me changes only those.
- [ ] The sheep only ever shows idle and happy here; a tap shows a bubble and no hop.
- [ ] Tiles are top-aligned under the tabs, the grid scrolls in its own panel, and nothing is under the button.
- [ ] "That’s me!" stays disabled until the sheep has a name.

## 8 · Circle fork

- **Layout:** back chevron; the sheep (encouraging), "Reading is better together", one line, and two large cards.
- **Buttons:** "Start a circle" (green outline, primary) sets `path: 'create'` → 9. "Join with a code" sets `path: 'join'` → 11.
  No other button.

**Acceptance**

- [ ] Each card sets `path` and continues; the chevron goes back to 7.
- [ ] Nothing is cut off on an iPhone SE.

## 9 · Name your circle (create)

- **Layout:** back chevron; the sheep and "Every flock needs a name. What’s yours?"; the circle name field (max 24, required);
  four chips (The Flock, Morning Light, Sunday Crew, Iron Sharpens); days a week 3 / 5 / 7 (default 5).
- **Buttons:** "Next", disabled until there is a name → saves `circleName`, `daysPerWeek` → 10.

**Acceptance**

- [ ] The name is capped at 24 and required; a chip fills the field.
- [ ] Days default to 5; the footer rides the keyboard.

## 10 · Invite friends (create)

- **Layout:** back chevron; "Invite your friends"; a permission card "Find friends in your contacts" with "Allow contacts".
- **Permission:** the OS contacts permission is asked **only** when "Allow contacts" is tapped (`expo-contacts`;
  iOS `NSContactsUsageDescription` "Biblemates shows your contacts so you can pick friends to invite. Contacts are never
  uploaded."; Android `READ_CONTACTS`).
- **Granted:** an alphabetical list (name and first phone number) with checkboxes, up to 10. Held in memory only, never sent anywhere.
  The invites cannot be sent yet: the code exists only once the circle does (13).
- **Denied or unavailable:** a short note and "Share a link instead" (skips to 12; the share happens on 13).
- **Buttons:** "Continue with N friends" (disabled with none), "Skip for now" → 12.

**Acceptance**

- [ ] No OS prompt before the tap; denied and unavailable both leave a way forward.
- [ ] The list is A to Z; the 11th pick is ignored; the picks live in the draft and nowhere else.

## 11 · Join with a code

- **Layout:** back chevron; the sheep and a bubble; a code field (6 to 10 hex characters, uppercase, monospace); helper text.
- **Behaviour:** when the code has a valid shape the circle is looked up (`preview_circle`, read-only, works signed out) and shown as a
  green chip "Found: <circle name> · N sheep". A wrong code shows a friendly inline message; a failed lookup says so. Never a blank screen.
  A circle of six is full: it says so, and the button becomes "Start your own" → 9. If the last seat goes during the sign-up, the account is
  made without a circle and the app opens on the Circle tab, which says the same (migration `20261225170000_circle_limit`).
- **Buttons:** "Join circle", enabled only for a found circle → saves `inviteCode`, `circleName` → 12. A link
  `…/onboarding/11?code=XXXXXX` prefills the field.

**Acceptance**

- [ ] Nothing is looked up until the shape is valid; only a found circle can be joined.
- [ ] A missing circle, a full one and a network error each show their own message.

## 12 · Save your progress (sign up / log in)

- **Layout:** back chevron; the player’s sheep in a gold ring, "Save your progress", one line of copy, a green chip with the circle
  ("The Sunday Crew · 3 friends" or "Joining Sunday Crew"); stacked buttons: Continue with Apple (black, iOS), Continue with email
  (green); "Already have an account? Log in"; Terms and Privacy. There is no Google button until Google sign-in is configured.
- **Email:** opens inline: "Create account | Log in". Create account has "What should your circle call you?" (`displayName`), email,
  password (`MIN_PASSWORD`); "Other ways to continue" returns. Validation is `isEmail` and `MIN_PASSWORD`.
- **Data:** the payload is `{ path: 'create', circleName, daysPerWeek, look }` or `{ path: 'join', inviteCode, look }`. The database
  (migration `20261223120000_onboarding_circle`) makes the profile with the display name and `sheep_look`, creates the circle (the
  player owns it) or joins it, and gives the lesson’s mixed seed once (`pasture_gifts`, ref `onboarding-lesson`). Apple signs in
  on a scratch client and writes in one `complete_onboarding` call before the real client gets the session, so the auth guard does not
  move the player mid-write. The onboarding tail (`lib/onboarding-tail.ts`) goes up before the account exists.
- **Forgot password?** (log in, and after "You already have an account.") → `/reset-password`: email, 6-digit code, new password.
- **Log in:** an existing account skips the draft write → `/welcome-back` → the app, or the page before it.
- **Leads to:** create → 13; join → the app, or the page before it. A failure stays here with the error and the draft intact.

**Acceptance**

- [ ] Create and join write the draft in one call; log in writes nothing.
- [ ] Apple: the circle calls the player by their sheep’s name.
- [ ] A failure shows the error and keeps the draft; with email confirmation on, "Check your inbox".
- [ ] The wrong invite code error is readable.

## 13 · Send your invites (create)

- **Layout:** "CIRCLE READY!", the circle’s real invite code (read from the new circle; tap to copy), the picked friends each with a
  "Send" button (turns "Sent ✓"), the sheep celebrating.
- **Buttons:** "Send invites" sends all, one text at a time (`expo-sms`, falling back to the share sheet); a cancelled text stops the
  run. With nobody picked it is "Share invite link" (the system share sheet). Once done it is "Continue". "Skip for now". Both lead to the app, or the page before it.
  The message names the circle and carries the code, and where to get the app when `app_config.install_url` is set.

**Acceptance**

- [ ] The code is the circle’s own and copies on tap.
- [ ] Each friend and the whole list show Sent ✓; a cancelled composer leaves that friend unsent.

---

## Flow wiring + persistence

- **Purpose:** make the steps one flow. Answers last for the app session only.
- **Scope:** `OnboardingStepIdSchema` (1 to 13), a typed onboarding draft (Zod schema in `packages/shared`) held in memory, the
  create / join paths, and the sign-up write in 12. The draft is not saved to disk: closing the app mid-flow starts onboarding over at 1.
- **Moved out of onboarding:** notifications (`PushPrimingSheet`, offered after the first finished session or reading), the rating
  ask and the referral source (to be re-added in the app).

**Acceptance**

- [ ] Draft type comes from the schema in `packages/shared`; killing the app mid-flow starts over at 1.
- [ ] Back works from 8 to 12 (the chevron) and Android hardware back matches; 13 has no way back.
- [ ] Unit tests cover next-step for both paths, the invite-code shape, the create and join payloads, the contacts
      denied path and the invites-sent state.
- [ ] `e2e/screens.spec.ts` captures every numbered step and checks the layout on three phone sizes.

---

## Subscription

- **Decision:** no free version. Everyone needs an active subscription (`pro`), testers too: theirs is Apple's free test purchase. Whoever
  has none sees the page before the app (`components/ProGate.tsx`), shown by the `(main)` layout in place of everything else.
- **Before subscribing** the first visit shows Woolly while the store checks access and Superwall opens
  `pro_gate`. Dismissing it reveals three portrait screenshots of Pasture, Lesson and Circle on one screen.
  The button reads Try for $0.00 for eligible US free trials and See plans otherwise.
  The device remembers the dismissal per account. Restore purchases, help, log out, delete account,
  privacy and terms remain under Account & help. Store failures allow a manual retry.
- **In at once** when `pro` becomes active, however: purchase, restore, a gift from the RevenueCat dashboard (asked for every 20 s and
  when the app comes back), or one that was already there. A sandbox subscription counts.
- **Never on the splash, never a wrong lock** (`lib/pro.ts`): the store's last answer is kept per account with its end date. Known to have
  Pro: in from the first frame, and until that date plus 3 days while the store cannot be asked. Nothing known: the page, with "We could
  not reach the store. Try again." after 6 s.
- **When it ends:** the page says "Your test subscription has ended. Start it again, it is free while testing." (sandbox) or "Your
  subscription has ended." It is looked at when the app opens or comes back, not in the middle of something. Bought again, the player is
  back where they were. Farm, streak and circle are untouched.
- **The circle** waits for a member only from their first study, and not on days they have no subscription (SQL `streak_day`).
- **The paywall** (`superwall/paywalls/pro`): the still Woolly, "Start your free week" only when the store says a trial is open to this
  person, three benefits, the plans, a timeline with the real date and price, "No payment due now", Restore, Terms, Privacy, and a close
  button that is always there. Without prices: "We could not reach the store." and no buy button.
- **Who sells:** Superwall shows, RevenueCat (`react-native-purchases`) buys; its webhook fills `subscriptions`, which the chat server and
  the streak read. The chat has no free messages: subscribers only, within a limit per minute.
- **Settings:** "Biblemates Pro: active", Manage, Restore purchases. Nothing is sold inside the app.
- **Development:** a build without a RevenueCat key is open (CI, web); `check-release-env` refuses a release without one. There is no
  other switch: only the store decides.

**Acceptance**

- [ ] No way into the app without an active subscription, old links (`/paywall`, `/onboarding/14`) included.
- [ ] Nobody is stuck on the splash or on the page, and nobody who has paid is locked out by a bad connection.
- [ ] Prices and dates are the store’s; who had a trial sees no trial words.

---

## Reference images not numbered

| File           | What it is                              | Why it isn't numbered            |
| -------------- | --------------------------------------- | -------------------------------- |
| `IMG_2210.PNG` | Home: verse card, topic grid, ask bar   | Post-onboarding app, not a step  |
| `IMG_2211.PNG` | Today tab: greeting, verse, Listen/Read | Post-onboarding app, not a step  |
| `IMG_2212.PNG` | Paywall                                 | Structure only; see Subscription |

## Open questions

1. **Rating ask and referral source:** dropped from onboarding. Re-add them in the app (after the first week, in Settings).
2. **Stakes:** a circle’s stakes are optional now (null is allowed); nothing in onboarding asks for them.
3. **Google sign-in:** the button appears once Google OAuth client IDs are configured (not yet).
4. **Players without a circle** (a joiner whose code later failed, an account made on the old build) keep working: the tabs, guided
   sessions, reader, notes and Scripture chat work; only celebrate sends them to circle-setup.
