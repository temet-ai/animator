# Model library

CC0 models ready for scenes. Each pack has `INDEX.md`, which lists every model's size in metres,
triangles, rig and clips, with a link to its source page. Pick from the index, copy the file
into `scenes/<name>/assets/`, shrink it with `tools/assets/strip.mjs`, and add a row to that
scene's `assets/LICENSE.md`.

| Pack | Author | What | Licence |
|---|---|---|---|
| [ultimate-space-kit](ultimate-space-kit/INDEX.md) | Quaternius | ships, rocks, planets, mechs, rigged enemies and astronauts, base buildings | CC0 |
| [kenney-city-kit](kenney-city-kit/INDEX.md) | Kenney | city towers and blocks | CC0 |
| [kenney-building-kit](kenney-building-kit/INDEX.md) | Kenney | building parts: walls, roofs, windows | CC0 |

Add a pack from Poly Pizza with the loop in `tools/assets/fetch-bundle.sh <bundle-id> <folder> <author>`,
then run `node tools/assets/catalog.mjs library/<folder>`.
