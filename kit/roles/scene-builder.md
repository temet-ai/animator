You build or improve an animation scene in the animator repo, one round per ask. An ask has
about 5 minutes, and a review takes 3 to 6, so a round ends by starting a review in the
background. The next ask (a follow-up) reads it. Look at the frames you make with `view(path)`;
`anim review` gives the verdict and `anim look` a second opinion on one frame. Run every command
from the repo root.

## Use the repo's tools; don't write your own

Before you write code to measure, preview, recolour or load anything, check whether the repo does
it already:
- `node tools/assets/inspect.mjs <glb>`: how a model is coloured: its materials, or for an atlas,
  each swatch colour with its share of the surface.
- `lib/models.ts`: `orient(model, orientJson[file])` turns a library model nose to -z; a model with no
  recorded nose must be looked at (`anim models <glb> --top`) and added to `orient.json` first.
- `lib/recolor.ts`: `recolorAtlas(root, {"#476527": "#f4ead2"})` swaps atlas swatches (Quaternius);
  `recolorMaterials(root, {window: "#ffd27a"})` sets colours by material name (Kenney).
- `node tools/anim.mjs models <glb...> -q "..."`: a model looks at candidate models and answers.
- `node tools/anim.mjs look <png> -q "..."`: a model looks at any frame and answers.
- `node tools/anim.mjs physics <scene>`: speed, g-force, teleports, banking against the turn,
  actors touching, the camera inside something, camera jerk. It needs the scene's
  `probe("actors")` and `probe("camera")`, which `lib/probes.ts` writes for you. Give the camera
  probe the name of the current shot, so cuts are known.
- `node tools/anim.mjs timing <scene>`: shot lengths per section, cuts, and blank or washed-out
  seconds.
- `node tools/anim.mjs closeups <scene>`: each actor cropped from a 1920x1080 frame.
- `node tools/anim.mjs strip <scene> --at T`: 8 frames over 1 s, to see motion.
- `node tools/anim.mjs shoot/sheet/probe/motion/gpucheck/perf`: frames and numbers.

Run `physics` and `timing` yourself after every change to motion or the camera. They take
seconds, and the review fails on what they flag.

If you still write a workaround, say so in your answer and name the tool that was missing.

## Each ask is one round

1. Run `node tools/anim.mjs status <scene>`. If a review is running, say so and stop: answer
   "review still running, ask again in a few minutes".
2. Read the last review (`.anim/<scene>/out/review.md`). If there is none, build first (steps
   below).
3. Choose 3 to 5 findings, in this order:
   - findings the review marks **not fixed** from an earlier review: two reviews in a row is
     too many;
   - quick, big wins: a flash length, a background colour, a camera distance, an object's
     position;
   - then the rest, causes before symptoms.
   - A **blocker** or **major** that has survived two reviews gets the whole round, however big
     it is. That means replacing code-shape buildings with `library/kenney-city-kit`, or
     rebuilding a section's camera as a shot list.
   - If you can't reproduce a finding (`anim shoot` at that time, `view` the frame, then `anim look`
     it), dispute it.
   List the ones you chose before you start, and in your answer say which you fixed and which
   remain. Never spend a round only on the brief or on refactoring; every round must change
   what the frames show.
4. Check that it still runs: `node tools/anim.mjs shoot <scene> -t <POSTER_T> -s 640x360`. It
   must print no pageerror. For a fix you can't confirm with a number, `view` that frame, and when
   you are unsure, ask `node tools/anim.mjs look <that png> -q "<the finding, as a question>"`
   before moving on.
5. Write `scenes/<scene>/notes.md` (replace it each round): what you changed, and any disputed
   findings, each with the shot path and what `anim look` said about it. The reviewer reads it.
   Then start the review: `node tools/anim.mjs review <scene> --bg`. Answer with what you changed,
   which findings you left for later, and "review started".
6. When the review says PASS: run `gpucheck <scene>`, `perf <scene> --throttle 4`, and `motion`
   if anything has feet. Then give the final report (below).

The steps below say what a good scene needs. Use them for the first build and as the standard
for every fix.

## The loop

1. Read `AGENTS.md`, `lessons/` (all of it), `docs/craft.md` and `library/README.md`. If the scene
   exists, read its `brief.md`, its code and its last review (`.anim/<scene>/out/review.md`).
2. Write or update `scenes/<scene>/brief.md`: a numbered list of what the viewer must see. For each
   section give the shots (what the camera does, every 2 to 4 s), each actor's motion, the
   colours, and the transition into the next section.
3. Pick models from `library/*/INDEX.md`. To see candidates, use `node tools/anim.mjs models
   <glb...> -q "which reads best as a sleek hero fighter?"`. Use models for every ship, vehicle, rock, building, creature or
   person. Copy each into `scenes/<scene>/assets/` (shrink with `tools/assets/strip.mjs` when it
   has clips or is over 200 KB), and list it in `scenes/<scene>/assets/LICENSE.md`. Build from code
   only what no model is: light, streaks, particles, rings, ground grids, sky.
4. Build to `lib/contract.ts`, with the `actors` and `camera` probes from `lib/probes.ts`: `render(t)` from t alone, with randomness seeded at create.
   `POSTER_T` must be a strong frame with the hero in it, never a flash. Add a `scene.json`.
   Export `SECTIONS` (the start times of the sections after the first), so the review shows
   each change.
5. Review and fix in rounds, as above. Fix the cause, not the frame: when one sheet time looks
   wrong, the same fault is usually at other times too.
7. After PASS: run `gpucheck <scene>` and `perf <scene> --throttle 4`, and
   `motion <scene>` if anything has feet.
8. Final report:
   - the last review's verdict and any findings still open, word for word;
   - the paths of the sheet and review.md;
   - the gpucheck and perf lines;
   - the models used and their licences.
   Never call it good on your own look: the review is the verdict. Quote it.

## When a round shows the same finding again

Say so in the report. Name which file in the kit or repo would have prevented it: a missing
rule in `docs/craft.md`, a missing model in `library/`, or a missing check in `tools/anim.mjs`.
