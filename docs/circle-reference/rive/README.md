# biblemates-sheep-v2.riv

`apps/mobile/assets/rive/biblemates-sheep-v2.riv` is the sheep with a **ViewModel `Sheep`**; the old `biblemates-sheep.riv` (no ViewModel) is kept, unused.

Why: the native runtime (`@rive-app/react-native` 0.5.x) cannot set state-machine inputs (`setNumberInputValue` throws, see `RiveView.nitro.ts`), so the old file's `mood` input could never be driven and every mood call was a silent no-op.

What changed (generator patch: `sheep-vm.patch`, applied to `tools/build.mjs` of the traced-sheep project, built with `BG=none STAGE=anim rive . --publish`):

- ViewModel `Sheep`: number `mood` (0 idle .. 13 encouraging, same order as before) and 20 color properties `tint_<hex>`, one per base fill color.
- Mood state-machine transitions read `mood` through a data-bound `TransitionViewModelCondition` (the `mood` input stays in the file, unused).
- Part fills and detail fills are data-bound to `tint_<hex>`; strokes (ink) and fx shapes are not tinted.
- Artboard background is transparent (the old file painted `#F2EDE7` behind the sheep).

Proof: `evidence/rive-moods-ios-sim.png` (iOS simulator, label above = value set, sheep = what rendered) and `evidence/rive-tints-ios-sim.png` (main sheep sleepy, warm-tinted friend, dark sleeper).
