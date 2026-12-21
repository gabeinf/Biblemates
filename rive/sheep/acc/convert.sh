#!/bin/bash
# regenerate acc/*.svg from the lab's sheepart.js, then each to RML (rive svg)
cd "$(dirname "$0")" && node export.mjs && for f in *.svg; do rive svg $f --fragment --size=200x200 --no-fit --no-center --out=${f%.svg}.rml --force --quiet; done
