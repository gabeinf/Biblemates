# Quests handoff bundle (3 rounds)
- `PROMPTS.md`: the 3 prompts for T3 Code.
- `SPEC.md`: measurements, states, behavior, copy.
- `screens/`: 6 key 3x renders.
- `reference/`: quests.template.html, quests.css, quests.wire.js, shared.css, icons-and-nav.js (exact lab code).
- `assets/biblemates-sheep.riv`: the sheep (no watermark).
Live lab: https://claude.ai/artifact/1QhDtMkgmgBhZ2pY34ReR9

## Repo notes

- Everything here is a read-only reference. Nothing under `reference/` is imported by the app.
- `assets/biblemates-sheep.riv` is **not** moved to `apps/mobile/assets/rive/`: that folder already ships a different
  `biblemates-sheep.riv` (1,906,698 bytes vs 1,892,785 here), and the app loads it. Decide whether this one replaces it
  before copying. Metro already bundles `.riv` (`apps/mobile/metro.config.js`).
