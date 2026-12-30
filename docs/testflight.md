# The first TestFlight build

From a green check to an invited tester, in order. What a step needs in detail is in [release.md](release.md) (addresses, keys, stores,
server) and [content.md](content.md) (what players get to do).

## 1. Everything the build stands on

Once, or when it changed. Each line is a section of release.md:

1. The five variables in EAS, and the Sentry key ([1](release.md#1-environment-variables)).
2. App Store Connect, RevenueCat, Superwall ([2](release.md#2-store-and-purchase-setup-order-matters)). The Paid Apps Agreement has to
   be Active, and one Superwall campaign has to listen to `pro_gate`: without it nobody gets in.
3. The chat server ([3](release.md#3-deploy-the-chat-server)).
4. The database ([4](release.md#4-database)), and right after it the three functions with their secrets ([5](release.md#5-functions-and-push-notifications)).
5. The reset email and your own SMTP ([4](release.md#password-reset-emails)).
6. Content: [content.md](content.md), "A month, in this order".

## 2. The check

```sh
pnpm testflight:check
```

It reads and changes nothing, prints names and never a value, and says the next step for each ❌. The ❔ lines are for you to look at.
A ❌ at `install_url` is right before the first build: there is no link yet. So is one at content if you want the app's own quests.

## 3. Build and send

```sh
git switch master && git pull && pnpm install
cd apps/mobile
eas build -p ios --profile production      # the first time it asks to make certificates and the push key: yes
eas submit -p ios --latest                 # to App Store Connect. It asks for the app's Apple ID once
```

Apple works on the build for 10 to 30 minutes and then sends an email.

## 4. Invite

**The shortest way: internal testers, no review.** App Store Connect → Users and Access → add the person (any role, up to 100 people).
Then Biblemates → TestFlight → Internal Testing → **+** → a group, with the build and the person in it. They get an email, install
Apple's TestFlight app and open the invitation.

**A link for everybody: one review.** TestFlight → External Testing → **+** → a group → add the build → fill in Test Information
(your email, "What to test") → send it to Beta App Review, about a day, once per version. The reviewer needs an account: make one in
the app, [give it Pro](release.md#give-pro), and write its email and password into the sign-in fields. After that, **Create Public Link**. Put the
link into `app_config` → `install_url` ([how](release.md#what-the-app-is-told-without-a-new-build)): from then on invites carry it.

**What to test**, to paste:

> Thank you for trying Biblemates! Please make an account and start a circle, or join mine with the code I sent you.
>
> 1. The app asks for a subscription. It is free while testing: choose a plan and confirm. Apple does not charge you.
> 2. Come back for a few days. Read, pray, do a quest or two, and look after your pasture.
> 3. Invite one friend to your circle and see if you light the fire together.
>
> Tell me what confused you, what broke, and what you looked forward to. Take a screenshot in the app and tap Share → Send Beta
> Feedback, or shake out your thoughts in an email. Thank you, baa!

## 5. How testers buy for free

They buy like everybody, with their own Apple Account; Apple runs it as a test, so nobody is charged. Whatever the plan, it renews
once a day, up to 6 times, and then ends by itself. The page before the app then says "Your test subscription has ended. Start it
again, it is free while testing." Farm, streak and circle are as they were.

**Try it first yourself**, on a phone (the simulator has no store and no push):

1. Sign up and finish onboarding. Only Woolly should appear while the paywall loads. Choose No thanks.
   Check the Pasture, Lesson and Circle previews together. All three should fit side by side. Reopen the app with
   the same account and verify the previews return without an automatic paywall. Restore is under Account & help.
2. Try for $0.00 (See plans without a confirmed free trial) → Annual → confirm. The app opens at once, and the chat answers. RevenueCat, with "Sandbox data" on, shows `pro`.
3. Delete the app, install it again, log in: it opens. If not, Restore purchases.
4. Settings → Manage → Cancel. When the day is over the page is back. Buy again.
5. The free week is offered once per person. For a fresh start: App Store Connect → Users and Access → Sandbox → a new account; on the
   phone Settings → Developer → Sandbox Apple Account.
6. Flight mode, open the app again: you are in.
7. From a second account in your circle, light the fire or send a nudge: a push comes.
8. Five more minutes with the pasture: [pasture-phone-check.md](pasture-phone-check.md).

## 6. When a test purchase fails

**So that the tester can go on:** give them `pro` in the RevenueCat dashboard ([how](release.md#give-pro)). The app opens within half a minute.

| They see                                               | Look at                                                                                                 |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| "We could not reach the store. Try again." on the page | Superwall: no campaign on `pro_gate`, or it is paused, limited or filtered; the paywall was not shipped |
| "We could not reach the store." on the paywall         | App Store Connect: the two products and the Paid Apps Agreement                                         |
| The purchase fails at once                             | the RevenueCat key in EAS; the products in RevenueCat                                                   |
| They have bought and the app stays shut                | RevenueCat: the products are attached to the entitlement `pro`. Then Restore purchases                  |
| The app opens, the chat refuses                        | the webhook: its secret, and that it sends sandbox events (`revenuecat` function logs, 401)             |
| No push                                                | release.md, [5](release.md#5-functions-and-push-notifications): the checklist                           |
| "This build is missing its settings."                  | the variables in EAS, then a new build                                                                  |

## 7. Feedback

A screenshot in the app → Share → **Send Beta Feedback**, or the TestFlight app → Biblemates → Send Beta Feedback. You read it in App
Store Connect → TestFlight → Feedback, with crashes beside it. "Get help" in the app writes to `help_email` in `app_config`. Crashes
are in Sentry too.

## The next build

Whatever changed on the server first (release.md 3 to 5), then steps 2 and 3. Internal testers get it by itself; for the link, add the
build to the external group. A build stops working after 90 days.
