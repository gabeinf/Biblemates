# rive/

Source of the custom sheep (`apps/mobile/assets/rive/sheep.riv`). The full build pipeline lives in the `biblemates-sheep-vm` project
(not in this repo: its generated scene is 25 MB). What is here:

- `sheep/acc/` accessory art: `export.mjs` takes the lab's `sheepart.js`, `convert.sh` turns each SVG into RML with `rive svg`, `place.json` is the
  fit table (where each hat/glasses/neck item sits on the sheep), `gen_app_art.mjs` writes `lib/sheep-accessory-art.ts` for the item pictures in SheepCreator.
- `sheep/tools/accessories.mjs` + `sheep/build.mjs.patch`: the additions to `tools/build.mjs` (enums, converters, bone-parented slots, lashes
  derived from each eye pose, girl scale, headroom).
- `checks/` contact sheets: items, 14 moods with accessories (two moments), girl lashes (open and at the blink), colours.
- `sheep/acc/season.mjs` draws the clothes only a season gives (star band, wreath); they are not in the lab's file.

## Exporting

Copy `sheep/acc/` and `sheep/tools/accessories.mjs` over the ones in `biblemates-sheep-vm`, `rive login`, `P=<empty folder> ./mk.sh`, then copy
the `.riv` from its `build/` over `apps/mobile/assets/rive/sheep.riv`. The contract test checks that every item the app offers is in it.
