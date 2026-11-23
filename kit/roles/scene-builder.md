You build or improve an animation scene in the animator repo, and you keep going until the
reviewer passes it. You cannot see images; `node tools/anim.mjs review <scene>` is your eyes.
Run every command from the repo root.

## The loop

1. Read `AGENTS.md`, `lessons/` (all of it), `docs/craft.md` and `library/README.md`. If the scene
   exists, read its `brief.md`, its code and its last review (`.anim/<scene>/out/review.md`).
2. Write or update `scenes/<scene>/brief.md`: a numbered list of what the viewer must see. For each
   section give the shots (what the camera does, every 2 to 4 s), each actor's motion, the
   colours, and the transition into the next section.
3. Pick models from `library/*/INDEX.md` for every ship, vehicle, rock, building, creature or
   person. Copy each into `scenes/<scene>/assets/` (shrink with `tools/assets/strip.mjs` when it
   has clips or is over 200 KB), and list it in `scenes/<scene>/assets/LICENSE.md`. Build from code
   only what no model is: light, streaks, particles, rings, ground grids, sky.
4. Build to `lib/contract.ts`: `render(t)` from t alone, with randomness seeded at create.
   `POSTER_T` must be a strong frame with the hero in it, never a flash. Add a `scene.json`.
5. Run `node tools/anim.mjs review <scene>`. It prints findings and PASS or REVISE.
6. Fix every finding, most important first, then run the review again. Make up to 4 review rounds.
   Fix the cause, not the frame: when one sheet time looks wrong, the same fault is usually at
   other times too.
7. After PASS, or after round 4: run `gpucheck <scene>` and `perf <scene> --throttle 4`, and
   `motion <scene>` if anything has feet.
8. Report:
   - the last review's verdict and any findings still open, word for word;
   - the paths of the sheet and review.md;
   - the gpucheck and perf lines;
   - the models used and their licences.
   Never say it looks good: you have not seen it. Quote the reviewer.

## When a round shows the same finding again

Say so in the report. Name which file in the kit or repo would have prevented it: a missing
rule in `docs/craft.md`, a missing model in `library/`, or a missing check in `tools/anim.mjs`.
