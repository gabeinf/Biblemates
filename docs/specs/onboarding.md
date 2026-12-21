# Onboarding spec

What "done" means for each onboarding screen. Eight screens, about 90 seconds, **value before sign-up**: a sheep
talks you through one real verse, you make a sheep of your own, and only then does anything ask for an account.
Visual reference: the design lab's second phone (https://claude.ai/artifact/1QhDtMkgmgBhZ2pY34ReR9). The screens use the
live Rive sheep (`LambView`) and the real creator (`SheepCreator`, onboarding mode). Copy in quotes is final unless it
does not fit.

## Flow at a glance

```
1 peek ─┬─ "I already have an account" ──────────────────→ /sign-in (existing)
        ├─ "I have an invite code" → J join-code ─────────────────────────┐
        └─ "Hi, Woolly!" → 2 sneak peek                                   │
                              └→ 3 lesson: read ←─────────────────────────┘
                                 → 4 lesson: blanks → 5 lesson: say it → 6 lesson done
                                 → 7 make your sheep → 8 save your progress → /today
```

The join branch skips only the sneak peek (2). The circle is joined at sign-up (8), as before.

## Shared rules (apply to every screen)

- **Route:** step `N` lives at `apps/mobile/src/app/(auth)/onboarding/<N>.tsx` → `/onboarding/<N>`.
  The join branch is `/onboarding/join`.
- **Chrome:** 1 and 3–6 draw their own header (the peek has none; the lesson has a × and three pips) and
  have no back button. 2, 7, 8 and J show the shared header: back button and a progress bar along the user's path.
- **Sheep:** the Rive sheep with a mood (`SheepMood`; peek 9, happy 1, celebrate 3, sad 4, proud 8, thinking 11,
  curious 12, encouraging 13). Reduce-motion and a failed Rive load show the still sheep; every screen works without
  the animation.
- **Timers:** a screen's timed script (`components/onboarding/useScript.ts`) stops when the screen loses focus.
- **Feedback:** sound and haptics are no-op hook points (`lib/session-feedback.ts`, `haptic`), as in the guided sessions.
- **Layout:** the lab's 299-wide frame scaled to the screen (`useDesignScale`, `Box`, `Txt`); a footer button anchors to the
  bottom. Colors come from `theme/onboarding.ts` and the session/study palettes, never hard-coded in a screen.
- **State:** the lesson runs signed out and keeps its state (the 5 starter seeds, the name) in the in-memory draft. The
  sheep look is saved on the device by `look-store` and synced after sign-up.
- **A11y:** every tappable has an accessible label and a hit area of at least 44pt. Speech is a live region.
- **Screenshot:** `e2e/screens.spec.ts` captures each step as `artifacts/screenshots/onboarding-NN.png`.

---

## 1 · Peek

- **Purpose:** the first second speaks to you. The sheep pops up over the hill.
- **Layout:** dawn meadow, "BIBLEMATES" title, the sheep rising from behind the front hill (mood 9, then happy), a speech
  bubble above it, the button at the foot with two small links below.
- **Copy:** "…psst." → "Baa! Over here!" → "I’m Woolly, your little shepherd’s helper. Welcome to Biblemates!"
- **Buttons:** "Hi, Woolly!" (appears with the third line) → 2. Links (always there): "I already have an account" →
  `/sign-in`; "I have an invite code" → J.
- **Leads to:** a signed-in user goes straight to `/today` (root guard). Onboarding never resumes.

**Acceptance**

- [ ] The three lines play in order and "Hi, Woolly!" is hidden until the third.
- [ ] Both links work from the first moment.
- [ ] Reduce-motion: the sheep is already up, nothing slides.
- [ ] Leaving the screen stops its timers.

## 2 · Sneak peek

- **Purpose:** show the app's value in three cards before asking anything.
- **Layout:** the sheep and a bubble on top, a horizontally swipeable deck (Today’s Path, "Your circle, around one fire",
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
- **Header:** × (back to the screen before the lesson) and pips 1 of 3.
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

- **Layout:** meadow, falling leaves (none with reduce-motion), "LESSON DONE!", a "+5 seeds" pill, the sheep celebrating, a pot
  with the first sprout growing.
- **Data:** writes `seeds: 5` to the in-memory draft. The seeds are paid at sign-up (see 8).
- **Buttons:** "Make my sheep" → 7.

**Acceptance**

- [ ] The draft holds 5 seeds; coming back to the screen never makes it 10.

## 7 · Make your sheep

- **Purpose:** make your sheep: it is the face the circle sees (Today, Circle, avatars).
- **Layout:** the shared header, then the full creator (`components/SheepCreator.tsx`, onboarding mode): the Rive sheep in its
  backdrop ring, Surprise me and the **Gender** button either side, a name field, then Wool, Face and Cheeks tiles.
- **Inputs:** wool (10 colours), face (tan, caramel, cocoa, rose; never stone or snow), cheeks (none, pink, coral), gender
  (boy / girl: lashes, shorter proportions, rosy cheeks), sheep name (required, max 14).
- **Buttons:** "That’s me!" (disabled until there is a name) → 8. No close button.
- **Persistence:** the look is saved on the device at once (`lib/look-store.ts`) and written to `profiles.sheep_look` by
  `useLookSync` once the account exists.

**Acceptance**

- [ ] Only Wool, Face (four skins) and Cheeks are offered; hats, glasses, neck and backdrop live in the app’s creator.
- [ ] A pick changes the sheep at once while it keeps idling and blinking; the girl variant shows lashes.
- [ ] "That’s me!" stays disabled until the sheep has a name.

## 8 · Save your progress (sign up)

- **Purpose:** create the account. No circle is asked for.
- **Layout:** a top-right "Have an invite code?" chip (hidden when a code was entered earlier), the heading "Save your progress",
  the field "What should your circle call you?" (this is `displayName`; the sheep name stays the sheep’s), "Continue with Apple",
  "Continue with email" (email and password), and a privacy note.
- **Buttons:** each provider → auth → one write → `/today`, which shows Day 1, the first goal done, the player’s own sheep and the
  sheep’s welcome bubble (`lib/welcome-store.ts`).
- **Data:** the payload is `{ path: 'solo' }`, or `{ path: 'join', inviteCode }` (a code from J or the chip). The database
  (migration `20261222120000_onboarding_solo`) creates the profile and no circle for `solo`, joins the circle for `join`, and
  grants the lesson’s 5 seeds once (ledger reason `session`, ref `onboarding-lesson`).

**Acceptance**

- [ ] The name is required before either provider works.
- [ ] Email path reuses the existing validation (`isEmail`, `MIN_PASSWORD`) and Supabase auth.
- [ ] A failure leaves the user here with an error and the draft intact; success clears the draft.
- [ ] Solo: no circle, 5 seeds. Join: the circle is joined and the seeds paid. The join error (wrong code) shows and can be retried.
- [ ] Lands on Today with Day 1, the first goal done (on this device only: no extra seeds), the player’s sheep and the welcome bubble.

## J · Join with code (branch)

- **Purpose:** let an invited member join an existing circle. Reached from the peek’s "I have an invite code" link.
- **Layout:** headline, a code field (auto-uppercase, monospace), helper text, and a primary button. Pasting a full invite link
  pulls the code out of it.
- **Buttons:** "Join circle" → check the code format (6 to 12 hex characters, as `circles.invite_code` makes them), save
  `{ path: 'join', inviteCode }` to the draft → 3 (the lesson). The circle itself is joined when sign-up runs in 8.

**Acceptance**

- [ ] Field auto-uppercases, accepts paste, and caps at 12 characters.
- [ ] Pasting an invite link fills in just the code.
- [ ] Invalid format shows an inline error, and the button stays disabled.
- [ ] After sign-up (8) the circle is joined; a failure shows the error and the user can retry.
- [ ] Deep link `/onboarding/join?code=XXXXXX` prefills the field.

---

## Flow wiring + persistence

- **Purpose:** make the steps one flow. Answers last for the app session only.
- **Scope:** `OnboardingStepIdSchema` (1 to 8 and `join`), a typed onboarding draft (Zod schema in `packages/shared`) held in
  memory, path handling (solo vs. join), and the final write in 8. The draft is not saved to disk: closing the app mid-flow
  starts onboarding over at 1.
- **Moved out of onboarding:** circle creation (the Circle tab and `(main)/circle-setup`), notifications (`PushPrimingSheet`,
  offered after the first finished session or reading), the rating ask and the referral source (to be re-added in the app).

**Acceptance**

- [ ] Draft type comes from the schema in `packages/shared`.
- [ ] Killing the app mid-flow and reopening starts over at 1 with an empty draft.
- [ ] Progress bar is computed from the active path.
- [ ] Back navigation works from every step, and Android hardware back matches.
- [ ] Unit tests cover next-step resolution for both paths, the lesson’s blanks, and the sign-up payloads.
- [ ] `e2e/screens.spec.ts` captures every numbered step.

---

## Paywall placement

- **Purpose:** decide where, and whether, a paywall appears. Reference `IMG_2212` shows a
  plan-picker paywall (3 plan rows, the selected one outlined, savings badges, a feature
  checklist, and Terms / Privacy / Restore links) shown after onboarding, on top of the home screen.
- **Decision (placement):** the paywall appears **once, after the user's first completed reading**.
  It never appears during the 01 to 19 flow (never between 01 and 19), not right after 19, and not
  on a gated feature.
- **Form:** a dismissible full-screen sheet with a close button. Closing it returns the user to
  where they were, with nothing locked by that act alone.
- **Completed reading (defined):** the first successful "Mark Day N as read" in the Bible tab
  (`useMarkDayComplete`). The "shown" flag is stored on the device, so the sheet opens once per device.
- **Plans:** rows are single select, with the selected row outlined. Savings badges are computed
  from the store prices (for example, the per-period price of a longer plan against the shortest
  one), never typed in. Prices always come from the store, never hard-coded. Terms, Privacy and
  Restore links all work. Reference `IMG_2212` is for structure only; copy, plan names and visuals
  are original.
- **Decided:** the IAP provider is RevenueCat (`react-native-purchases`). One yearly subscription,
  $39.99/year, configured in the store product. The store product has a 7-day free trial for new
  subscribers only. The app never hard-codes the price, trial length or dates: it shows the
  trial, timeline and "No payment due now" only when the package has a free intro offer and the
  user is intro-eligible, and counts the dates from today. The reminder step appears only when a
  local reminder notification is actually scheduled.
- **No key, no sheet:** (applies to our fallback sheet; Superwall paywalls are gated by the dashboard campaign) without `EXPO_PUBLIC_REVENUECAT_API_KEY` and `EXPO_PUBLIC_PRIVACY_URL`, or
  when no offering loads, the paywall never shows and never blocks the app.
- **Build:** tracked in issue #83.
- **Superwall (#86):** Superwall decides when and which paywall shows, via the placement
  `first_reading_completed`; RevenueCat stays the purchase backend and entitlement source. If
  Superwall skips or errors, the sheet above is the fallback.
- **Temporary:** while testing, step 19 also registers `onboarding_completed` right after sign-up.
  This breaks "never between 01 and 19" on purpose. Remove it (and the dashboard placement) before release.

**Acceptance**

- [x] Placement decision recorded in this spec.
- [x] Paywall dismissible (close button) unless the decision says otherwise.
- [x] Plan rows are single select, with the selected row outlined. Savings badges are computed, not typed in.
- [x] Terms, Privacy and Restore links work.
- [x] Never interrupts the flow between 01 and 19. (Temporarily broken by `onboarding_completed` at 19, see above.)
- [x] Prices come from the store and are never hard-coded.

---

## Reference images not numbered

| File           | What it is                                | Why it isn't numbered                    |
| -------------- | ----------------------------------------- | ---------------------------------------- |
| `IMG_2210.PNG` | Home: verse card, topic grid, ask bar     | Post-onboarding app, not a step          |
| `IMG_2211.PNG` | Today tab: greeting, verse, Listen/Read   | Post-onboarding app, not a step          |
| `IMG_2212.PNG` | Paywall                                   | See "Paywall placement"                  |

## Open questions

1. **Rating ask and referral source:** dropped from onboarding. Re-add them in the app (after the first week, in Settings).
2. **Circle setup:** days per week, stakes and invite-your-circle are no longer asked in onboarding. The Circle tab and
   `circle-setup` only take a circle name today (an invite code is shown elsewhere in the app); decide where the rest lives.
3. **Solo players:** the tabs, guided sessions, Bible reader, seeds, streak and paywall work without a circle; the Bible
   screen’s reflections, prayer, celebrate and guided Together step still need one and send the player to circle-setup.
