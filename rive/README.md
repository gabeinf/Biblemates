# rive/

Source of the custom sheep (`apps/mobile/assets/rive/sheep.riv`). The full build pipeline lives in the `biblemates-sheep-vm` project
(not in this repo: its generated scene is 25 MB). What is here:

- `sheep/acc/` accessory art: `export.mjs` takes the lab's `sheepart.js`, `convert.sh` turns each SVG into RML with `rive svg`, `place.json` is the
  fit table (where each hat/glasses/neck item sits on the sheep), `gen_app_art.mjs` writes `lib/sheep-accessory-art.ts` for the item pictures in SheepCreator.
- `sheep/tools/accessories.mjs` + `sheep/build.mjs.patch`: the additions to `tools/build.mjs` (enums, converters, bone-parented slots, lashes
  derived from each eye pose, girl scale, headroom).
- `checks/` contact sheets: items, 14 moods with accessories (two moments), girl lashes (open and at the blink), colours.
- `sheep/acc/season.mjs` draws the clothes only a season gives (star band, wreath); they are not in the lab's file.

## Waiting for an export

`star` and `wreath` are in the art and the build, checked in the CLI's own renders (`checks/season-clothes.png`), but not yet in
`sheep.riv`: `rive . --publish` needs `rive login`. Until then the app draws none in their place (`NOT_IN_RIV` in
`lib/rive-contract.ts`). To finish: copy `sheep/acc/` and `sheep/tools/accessories.mjs` over the ones in `biblemates-sheep-vm`,
`rive login`, `P=<empty folder> ./mk.sh`, copy the `.riv` from its `build/` over `apps/mobile/assets/rive/sheep.riv`, empty `NOT_IN_RIV`, `pnpm verify`.
