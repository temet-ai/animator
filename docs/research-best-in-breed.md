# Tools and practice for making and checking three.js character animation

Researched 2026-11-23 against the repository as it stood at 10:26 SAST that day (`tools/anim.mjs`
with `shoot`, `rec`, `sheet`, `gpucheck`, `perf`, `probe`, `page`, `cvd`, `sync`; `lessons/`;
`.claude/skills/animate`; `.claude/agents/animation-reviewer.md`). Versions, licences and dates were
read from GitHub, npm, PyPI or the project's own page on that day. A claim with one source is
marked *(single source)*; a claim with no source is marked *(unsourced)*.

Verdicts: **adopt** (use it now), **try** (worth one trial against a real scene), **skip**, and
**operator** (needs a login, a paid account or Dawid's own browser, so a session cannot set it up).

What the repo has now, which every row is compared with: three 0.186.1, postprocessing 6.39.5,
glTF Transform 4.5.1 (library), meshoptimizer 1.3.0, pixelmatch 8.0.0, pngjs, playwright-core
1.56.1 driving the system Chrome, esbuild 0.25.0 (all from `package-lock.json`). On the machine:
ffmpeg n9.0.2, Blender 5.2.2 LTS, Chrome, Chromium. Not on the machine: gltfpack, toktx/ktx,
odiff, Python scikit-image, flip-evaluator.

## Steps we are missing

Ranked by how much each would have helped against the six bugs Dawid caught. Each one is a
practice the current loop does not have; the loop already has the whole-loop contact sheet, the
SwiftShader-against-GPU comparison at chosen times, the colour-blind images, the foot probe and
the reviewer agent.

1. **Make the motion numbers fail the check.** `anim probe` prints foot positions for a
   person to read. Add assertions over the whole path, each calibrated on one known-good and one
   known-bad case first (the repo's own lesson `trust-a-trace-over-a-detector`):
   - *Contact against geometry:* while a foot is planted (height and speed both under a
     threshold, the contact test NVIDIA's Kimodo code uses, see [kimodo feet.py][kimodo]), its
     height minus the height of the surface under it must stay within a few millimetres. On the
     stairs this fails on the step the walkers skipped.
   - *Path coverage:* every tread of a flight gets at least one planted foot per pass. This is the
     "leave one step early" bug as a number.
   - *Jerk of the hips:* the second difference of the hip height over t, sampled at 60 per second,
     must stay under a limit. A body that jumps one riser per step shows as a spike every step.
   - *Foot skate:* horizontal travel of a planted foot per contact.
   Would have caught: stairs left early, jerking a step at a time, and part of the IK crouch.
2. **Check the whole loop on the real GPU, and on a second GPU path.** `gpucheck` compares three
   chosen times. The black frame came from invalid colour values or a driver path, which can show
   at any time and on one backend only. The pmndrs maintainer traced earlier "black areas with
   bloom" reports to invalid colour values that give "undefined hardware behaviour" ([#526][pp526],
   [#547][pp547]). A three.js forum post reports `HalfFloatType` plus `samples: 4` rendering
   silently black on Intel through ANGLE/D3D11 while `gl.getError()` returned 0
   ([forum, 2026-09-14][forum-msaa], *single source*). Practice:
   - record the full loop with `--gpu` and run ffmpeg's `blackdetect` and `blackframe` over it
     (both installed);
   - read the composer's float buffer back once per section and fail on any NaN, Inf or negative
     value;
   - run the same sweep with `--use-angle=gl` as well as Vulkan, and on the Mac (Metal) before a
     release;
   - keep the known-bad composer settings (`multisampling: 4` with HalfFloat and bloom) as a
     fixture and prove that `gpucheck` fails on it.
   Would have caught: the black frame on NVIDIA.
3. **Turn "does anything change?" into a timeline the tool checks.** The sheet shows variety to a
   reader. Have the scene's `stats()` or `probe("timeline")` return, per section, the clip each
   group plays and the light colours, and fail when a group has one move for the whole loop or the
   lights have one hue. As a pixel-level check that needs no scene code, ffmpeg `signalstats`
   reports `HUEAVG` and `SATAVG` per frame; one hue cluster over the loop fails. `scdet` marks
   section changes.
   Would have caught: the same move forever, one light colour throughout.
4. **Limit how far IK may move a pose away from the clip.** Record, per joint, the angle between
   the clip's rotation and the final rotation after IK, and the hip drop against the clip's own
   hip height. Fail above a small limit (for example 10 degrees at the knee). The lesson
   `use-the-clip-not-ik-posture` already says IK is for small corrections; this makes "small" a
   number.
   Would have caught: the ugly IK crouch.
5. **Approve one hero still before building a system.** Studios settle the look on style frames
   and block poses before animating in detail *(unsourced as studio practice)*. Here that means:
   one close-up of one figure in its material and outline, next to the reference, shown to Dawid
   before 40 figures and a stage are built. The earlier research in `docs/stage-cover-research.md`
   recommended a procedural primitive rig on cost grounds without a picture, and several rounds
   went into it before "ugly box shapes". A look verdict in a research report needs a still.
   Would have caught: the box figures, earlier.
6. **Capture the GL state when the two renderers disagree.** When `gpucheck` fails, take a
   [Spector.js][spector] capture of the same frame on both and diff the render-target formats,
   sample counts and passes. The multisampled HalfFloat target would have been in the capture.
   Would have shortened: finding the cause of the black frame.
7. **Golden images for regressions.** Keep reference PNGs per scene at the poster time and one time
   per section, rendered on SwiftShader (the same pixels on every machine), and compare each change
   against them. three.js uses 0.1 per-pixel threshold and at most 0.1% differing pixels on
   400×250 JPEGs; Babylon.js uses 0.035 and 1.1% through Playwright (details below). Add FLIP's
   mean error as a second number when a diff needs explaining.
   Would have caught: none of the six first time, but stops a fixed bug from coming back.
8. **Score steps against the beat.** The Beat Alignment Score from the AIST++ paper takes the
   kinematic beats (local minima of joint speed) and measures the distance to the nearest music
   beat ([Li et al. 2021][aist]). With `BEAT` known, the music beats are exact. EDGE's authors
   point out it penalises half-time and double-time motion, so use it to find off-beat steps and
   do not tune toward its value ([EDGE][edge]).
   Would have helped with: the jerking, as a second signal.

## Verdicts

| # | Candidate | Area | Verdict | Why |
|---|---|---|---|---|
| 1 | Blender Lab MCP server (official) | agents | try | Official, GPL-3.0, has background-mode tools for headless batch work; Blender 5.2.2 is installed |
| 2 | mcp-for-blender (ahujasid, formerly blender-mcp) | agents | skip | Telemetry on by default, unauthenticated socket, same port as the official server; generation tools need paid keys |
| 3 | CloudAI-X threejs-skills | agents | skip | Targets r186, but its animation skill teaches `mixer.update(delta)`, which breaks the `render(t)` contract; no IK, retargeting or testing |
| 4 | Needle Inspector (with MCP) | agents | operator | Inspector is free; the MCP and AI editing are a paid Pro feature in a Chrome extension |
| 5 | three.js DevTools extension (mrdoob) | agents | operator | Free Chrome extension for live scene inspection in Dawid's browser; no automation API |
| 6 | glTF MCP servers (mcp-three, 3d-asset-processing-mcp) | agents | skip | No licence, few users; `gltf-transform inspect` does the same |
| 7 | HyperFrames render (installed skill) | agents, workflow | try | Apache-2.0, frame-exact BeginFrame capture with parallel workers; could replace the screenshot loop for long clips |
| 8 | three.js e2e harness practice | checks | adopt | The way three.js makes WebGL screenshots deterministic and the thresholds it uses |
| 9 | Babylon.js visualization tests practice | checks | adopt | Per-test thresholds and render counts through Playwright on WebGL1, WebGL2 and WebGPU |
| 10 | pixelmatch 8.0.0 | checks | adopt | Installed; same algorithm Playwright and three.js thresholds are expressed in |
| 11 | ffmpeg analysis filters | checks | adopt | Installed; `blackdetect`, `blackframe`, `freezedetect`, `scdet`, `signalstats`, `ssim`, `tile` cover black frames, frozen motion, section changes and colour per frame |
| 12 | `@playwright/test` `toHaveScreenshot` | checks | try | Gives golden images an update flow (`--update-snapshots`); the repo uses playwright-core without the runner |
| 13 | NVIDIA FLIP (flip-evaluator 1.7) | checks | try | BSD-3-Clause perceptual difference with an error map; Python, so a second tool chain |
| 14 | Spector.js 0.9.33 | checks | try | MIT; programmatic `captureCanvas` returns every GL call and render-target format as JSON |
| 15 | stats-gl 4.2.3 | checks | try | MIT; GPU time per frame from timer queries on the real GPU, which `perf` does not measure |
| 16 | odiff 4.5.0 | checks | skip | Faster than pixelmatch, but pixelmatch is installed and fast enough at these sizes |
| 17 | ssim.js 3.5.0 | checks | skip | Repository archived; ffmpeg's `ssim` filter is installed |
| 18 | webgl-lint | checks | skip | Catches GL errors; the known black-frame case raised none |
| 19 | r3f-perf | checks | skip | React Three Fiber only |
| 20 | `SkeletonUtils.retargetClip` (three 0.186) | animation | adopt | Installed; three's own retargeting example was updated 2026-10-06 |
| 21 | Quaternius Universal Animation Library 1 and 2 | animation | try | CC0, 120+ and 130+ clips on one humanoid rig, root motion on or off; needs retargeting to the Animated Men/Women rig |
| 22 | CMU Graphics Lab Motion Capture Database | animation | try | "may be copied, modified, or redistributed without permission"; 2,605 trials including dance; ASF/AMC needs conversion, retargeting and cleanup |
| 23 | Mesh2Motion | animation | try | Open-source Mixamo alternative (MIT code, CC0 animations per its README), self-hostable, exports GLB |
| 24 | Mixamo | animation | operator | Adobe ID login; royalty-free when built into a product, raw file redistribution restricted |
| 25 | Bandai Namco Research Motion Dataset | animation | skip | CC BY-NC 4.0; temet.ai is a company site |
| 26 | AIST++ | animation | skip | Annotations CC BY 4.0, but uses the SMPL body model under its own licence; repository archived 2024-06-12 |
| 27 | ozz-animation foot IK method | animation | adopt | Published step list for foot placement: lower the pelvis by the lowest foot, pole from the original knee, aim the ankle to the floor normal |
| 28 | Foot-contact test (Kimodo-style) | animation, checks | adopt | Height and speed thresholds define a planted foot; basis for steps 1 and 4 above |
| 29 | Dead blending (Holden 2023) | animation | try | Smoother move changes than a crossfade between very different poses; small code |
| 30 | Beat Alignment Score | animation, checks | try | Standard metric for dance against music; known blind spots |
| 31 | retargeting-threejs (upf-gti) | animation | try | Apache-2.0 retargeter with explicit bind-pose modes, for when `retargetClip` breaks on rest-pose differences |
| 32 | Rokoko Studio Live for Blender v1-4-4 | animation | try | LGPL-3.0 add-on with a retargeting panel, released 2026-11-12; GUI-driven |
| 33 | Motion matching | animation | skip | No maintained web library; a fixed choreographed loop does not need a search over clips |
| 34 | `CCDIKSolver` (three 0.186) | animation | skip | Installed, but an analytic two-bone solve is exact for legs |
| 35 | glTF Transform CLI 4.5.1 | assets | adopt | `inspect`, `validate` (bundles the Khronos validator) and `resample` on top of the library already used |
| 36 | gltfpack 1.3.0 | assets | skip | Overlaps glTF Transform's meshopt and quantize; its npm build lacks texture compression |
| 37 | KTX2/Basis (KTX-Software 5.0.0-rc2) | assets | skip | The figures use vertex colours; there are no large textures to compress |
| 38 | Blender headless (`blender -b -P`) | assets | try | Installed (5.2.2); batch retarget, bake and export glTF from a script |
| 39 | Quaternius, Kenney, KayKit (CC0) | assets | adopt | CC0, commercial use, no attribution; Quaternius is in use |
| 40 | Poly Pizza | assets | adopt | Licence is per model, shown on each page and in its data (`"Licence":"CC0 1.0"` on Man in Suit, used here) |
| 41 | Sketchfab CC0 models | assets | operator | Downloads need a Sketchfab account |
| 42 | `MeshToonMaterial` and inverted-hull outlines (in use) | look | adopt | Cheapest outline on phones; keep |
| 43 | Depth and normal edge detection (Sobel) | look | try | Better crease lines at distance, but costs a normal pass; only if the hull breaks up |
| 44 | postprocessing 6.39.6 | look | adopt | Patch release, supports three below 0.188 |
| 45 | postprocessing 7.0.0-beta.16 | look | skip | Beta, WebGL only; WebGPU support comes later |
| 46 | WebGPURenderer and TSL | look | skip (for now) | Manual still calls it experimental; drops `onBeforeCompile`, `ShaderMaterial` and `EffectComposer`, so pmndrs postprocessing goes too |
| 47 | lil-gui | workflow | adopt | MIT, already shipped inside three (`three/examples/jsm/libs/lil-gui.module.min.js`, 0.17.0) |
| 48 | Tweakpane 4.0.5 | workflow | skip | Last release 2024-11; lil-gui is already there |
| 49 | Theatre.js 0.7.2 | workflow | skip | No commit since 2024-04; the studio package is AGPL-3.0 |
| 50 | CCapture.js 2.0.0 | workflow | skip | Rewritten 2026-07, but it fakes the page clock, which `render(t)` makes unnecessary |
| 51 | canvas-record 6.0.1 | workflow | try | MIT; WebCodecs encode inside the page, skipping a PNG per frame |
| 52 | mediabunny 1.66.2 | workflow | skip | MPL-2.0 muxer; lower level than canvas-record for the same job |
| 53 | Vite 8.3.8 dev server | workflow | try | Hot reload of scene code while a lil-gui slider holds t; esbuild is enough for the tools |

Counts: adopt 13, try 17, skip 19, operator 4 (53 rows; row 46, "skip for now", is counted as skip).

Install entries for the adopt rows that need one (run in `~/projects/temet/animator`):

```
npm install -D -E @gltf-transform/cli@4.5.1
npm install -D -E postprocessing@6.39.6
npm install -D -E @types/three@0.186.0      # the lock has @types/three 0.187.0 against three 0.186.1
```

lil-gui needs no install: `import { GUI } from "three/examples/jsm/libs/lil-gui.module.min.js"`. If a
newer one is wanted: `npm install -D -E lil-gui@0.21.0`. pixelmatch 8.0.0, three 0.186.1 and
ffmpeg are already in place.

## 1. Agent skills, MCP servers and agents

**Nothing from Anthropic covers 3D.** `anthropics/skills` and `anthropics/claude-plugins-official`
list no three.js, Blender or animation skill or plugin (checked 2026-11-23). The closest is
`webapp-testing`, which drives Playwright and overlaps what `anim` does.

- **Blender Lab MCP server.** [projects.blender.org/lab/blender_mcp][blab]. Made by the Blender
  project. v1.0.3, 2026-09-11; repository updated 2026-09-29. GPL-3.0. Two parts: an add-on inside
  Blender and a Python MCP server (`blender-mcp`) talking to it over a TCP socket. Its tools
  include `execute_blender_code`, `execute_blender_code_for_cli` (runs in a background Blender
  process), blend-file summaries, `get_python_api_docs`, and screenshots of a Blender area or the
  whole window ([readme_tools.rst][blab-tools]). Releases ship a `.mcpb` bundle and an `mcp-*.zip`.
  Needs Blender 5.1 or later *(per the Hermes plugin docs and a Meshy guide; blender.org's page was
  behind a bot check)*; 5.2.2 is installed. In this repo it would drive retargeting and baking in
  `tools/assets/`. No login. Verdict **try**: the background-mode tools fit batch asset work
  without a GUI.
- **mcp-for-blender** ([github][ahuja]). MIT, 35.4k stars, last commit 2026-11-18; PyPI
  `blender-mcp` 2.0.0. Tools: run Python, `look` (viewport and render images), asset search from
  Poly Haven, Sketchfab and Poly Pizza, and 3D generation through Tripo, Hunyuan3D, Rodin and Meshy.
  Its README says the socket has no authentication, telemetry is on unless `DISABLE_TELEMETRY=true`,
  and generation needs those services' keys. Verdict **skip**: the official server covers the
  scripting, and both servers listen on the same port, 9876 *(port: Hermes plugin docs)*.
- **CloudAI-X/threejs-skills** ([github][cloudai]). MIT, 4.3k stars, last commit 2026-10-19. 13
  skills aimed at three r186, R3F 9.8, glTF Transform 4.5. Read the animation skill: it is built on
  `mixer.update(delta)` and a `Timer`, which the repo's contract forbids, and has nothing on IK,
  retargeting or checking frames. One fact worth keeping: a SkinnedMesh's bounding sphere is
  computed once, so a clip that moves it far can get it culled at the screen edge. Verdict
  **skip**.
- **Needle Inspector** ([needle.tools][needle]). Chrome extension for any three.js page: scene
  tree, live property edits, performance and memory panels. The MCP connection and AI editing are
  Pro, a one-time purchase. Licence not stated. Verdict **operator**.
- **three.js DevTools** ([Chrome Web Store][devtools]). v1.13, updated 2025-11-09, developer contact
  info@mrdoob.com. Inspects scenes and renderers in the page. The older `threejs/three-devtools`
  repository was archived in 2022. Verdict **operator**: it lives in Dawid's browser.
- **glTF MCP servers.** `basementstudio/mcp-three` (26 stars, no licence, last commit 2025-08-13)
  and `GeoLibra/3d-asset-processing-mcp` (0 stars, no licence). Verdict **skip**:
  `gltf-transform inspect` gives the same structure report from the command line.
- **HyperFrames** (installed as the `hyperframes` skills; [heygen-com/hyperframes][hf],
  Apache-2.0, npm 0.9.84 on 2026-11-23). It renders HTML to video by seeking each frame from time
  alone (`hf-seek`), which is the same idea as `render(t)`. Its renderer reports `beginframe
  capture` when Chrome's BeginFrame control is used, and runs parallel Chrome workers. In this repo
  it could replace `anim rec`'s screenshot loop for long or 4K review clips. Verdict **try**, only
  when `rec` becomes the slow step.

## 2. Automated visual checks

**How three.js makes WebGL screenshots repeatable** (`test/e2e/` on `dev`, read 2026-11-23):

- `deterministic-injection.js` replaces `Math.random` with a seeded sine hash, freezes
  `performance.now`, `Date.now` and `Date.prototype.getTime` at 0, and turns
  `requestAnimationFrame` into a single callback that fires once the harness says rendering may
  start. Videos are frozen at their current frame.
- `puppeteer.js` renders at 400×250, saves JPEG at quality 95, and passes when fewer than 0.1% of
  pixels differ at a per-pixel threshold of 0.1. It gives each example three attempts and keeps an
  exception list. Chrome runs with `--enable-unsafe-webgpu`, `--enable-features=Vulkan`,
  `--ignore-gpu-blocklist`, `--disable-gpu-driver-bug-workarounds`.
- It tests one frame per example. It does not test animation over time.
- The repo's contract already gives what the injection is for, since `render(t)` reads no clock.

**Babylon.js** ([visualizationPlaywright.utils.ts][bjs], updated 2026-09-14) runs the same scenes
on WebGL1, WebGL2 and WebGPU through Playwright's `toHaveScreenshot`, with `threshold` 0.035 and
`maxDiffPixelRatio` 1.1% unless a test sets its own `errorRatio`, a per-test `renderCount`, and a
seeded `Math.random`. Its reference images live per backend (`ReferenceImages/webgpu`). Verdict for
both: **adopt** the numbers and the per-backend references for step 7.

- **Playwright `toHaveScreenshot`** ([docs][pw]). `threshold` defaults to 0.2 in YIQ colour space;
  `maxDiffPixels` and `maxDiffPixelRatio` are set in config. It waits until two screenshots in a
  row match before comparing, which suits a still frame after `render(t)`. Apache-2.0,
  `@playwright/test` 1.65.1. The repo uses `playwright-core` 1.56.1 without the test runner.
  Verdict **try**. Entry: `npm install -D -E @playwright/test@1.65.1`.
- **pixelmatch** ([github][pixelmatch]) 8.0.0, 2026-10-06, ISC. Installed and used by `gpucheck`.
  Verdict **adopt**.
- **ffmpeg filters** (installed, n9.0.2): `blackdetect` and `blackframe` (black frames),
  `freezedetect` (frozen video), `scdet` (scene changes), `signalstats` (per-frame `YAVG`,
  `HUEAVG`, `SATAVG`), `ssim`, `psnr`, `xpsnr`, `libvmaf` (against a reference clip), `tile` (the
  sheet already uses it). Verdict **adopt** for steps 2 and 3.
- **NVIDIA FLIP** ([github][flip]). BSD-3-Clause (read from `LICENSE`), v1.7, PyPI
  `flip-evaluator` 1.7 uploaded 2025-11-07, repository commit 2026-10-13. Python, C++ and CUDA;
  compares PNG or EXR and draws where the difference is. Verdict **try**, for explaining a golden
  diff. Entry: `pip install flip-evaluator==1.7` (Python 3.10+).
- **Spector.js** ([github][spector]). MIT, npm `spectorjs` 0.9.33 (2026-09-14), commits to
  2026-11-13. `spector.captureCanvas(canvas)` with `onCapture` returns the frame's GL commands and
  state as JSON. Verdict **try** for step 6. Entry: `npm install -D -E spectorjs@0.9.33`.
- **stats-gl** ([github][statsgl]). npm 4.2.3, 2026-07-10, MIT in `package.json` (no licence file on
  GitHub). `new Stats({ trackGPU: true })` times GPU work with timer queries on WebGL2 or WebGPU.
  `anim perf` measures CPU frame time under throttling; this would add GPU milliseconds on
  `--gpu`. Verdict **try**. Entry: `npm install -D -E stats-gl@4.2.3`.
- **odiff** ([github][odiff]) 4.5.0, MIT. Verdict **skip** unless pixelmatch becomes slow.
- **ssim.js** ([github][ssim]) archived. Verdict **skip**; use ffmpeg `ssim`.
- **webgl-lint** ([github][lint]). Last commit 2025-04-26. Verdict **skip**: the forum report of the
  MSAA black canvas had `gl.getError()` at 0, so a GL error checker would have stayed quiet.
- **r3f-perf.** React Three Fiber only. Verdict **skip**.

## 3. Character animation

**Clip sources**

- **Quaternius Universal Animation Library** ([UAL 1][ual1], March 2025; [UAL 2][ual2], January
  2026). CC0. UAL 1 has 120+ clips (eight-way locomotion, jog, sprint, crawl, swim, sit, combat,
  emotes); UAL 2 has 130+ (combos, parkour, farming, fishing, zombie locomotion). One humanoid rig,
  exported with root motion or without. A free Standard portion; the Source edition with the
  `.blend` is paid. Neither page lists dance, stairs or clap. The Animated Men and Women rigs in
  use are a different rig, so these clips need retargeting. Verdict **try**.
- **CMU Graphics Lab Motion Capture Database** ([FAQ][cmu]). "The motion capture data may be
  copied, modified, or redistributed without permission." The home page counts 2,605 trials; a
  keyword search for "dance" returns modern-dance and other takes. Files are ASF/AMC, C3D and video;
  BVH versions are third-party conversions. Raw mocap: needs retargeting from its skeleton and
  cleanup of noise and foot contact.
  Verdict **try** for dance moves the CC0 packs lack.
- **Mesh2Motion** ([github][m2m]). Open-source app: import a GLB, fit a skeleton, preview and
  export animations as GLB. Its README gives MIT for code and CC0 for the art (GitHub shows no
  detected licence, so this is *single source*). 3.8k stars, last commit 2026-11-20, runs locally
  with `npm run dev` or Docker. Verdict **try**.
- **Mixamo** ([Adobe FAQ thread][mixamo]). Free with an Adobe ID. Adobe staff's forum FAQ allows
  royalty-free use in projects and forbids redistributing the raw character or animation files.
  A static site ships the GLB files to every visitor, so ask before relying on it *(Adobe's terms
  page itself was not found)*. Verdict **operator**.
- **Bandai Namco Research Motion Dataset** ([README][bandai]). CC BY-NC 4.0 per the README (news
  sites say BY-NC-ND). Verdict **skip**: non-commercial.
- **AIST++** ([site][aistsite]). Annotations CC BY 4.0; the code needs the SMPL model, licensed
  separately; repository archived 2024-06-12. Verdict **skip**.

**Retargeting**

- **`SkeletonUtils.retargetClip`** (installed in three 0.186.1). three's
  `webgpu_animation_retargeting.html` (updated 2026-10-06) shows the options: `hip` names the
  source hip bone, `hipInfluence` (0, 1, 0) drops horizontal hip travel, `scale` keeps the target's
  scale, a bone-name map and per-bone offset matrices. Forum threads report broken feet and hands
  when rest poses differ ([thread][retarget-forum]). Verdict **adopt**.
- **retargeting-threejs** ([github][upf]). Apache-2.0, last commit 2026-04-13, 48 stars. Retargets
  with explicit bind-pose modes (`DEFAULT` from the skeleton, `CURRENT` from current transforms)
  and can include parent transforms. Its README example pins three 0.166.1. Verdict **try** when
  `retargetClip` fails on a rest-pose mismatch.
- **Rokoko Studio Live for Blender** ([github][rokoko]). LGPL-3.0, v1-4-4 released 2026-11-12. Has a
  retargeting panel; both armatures must be in the same pose. Its README mentions no login for
  retargeting. GUI add-on, so headless use means calling its operators from a script *(unverified)*.
  Verdict **try**.

**Foot placement, blending and beat**

- **ozz-animation foot IK** ([sample][ozz]). MIT. Per frame: cast down from each ankle; set the
  ankle target from the hit and the floor normal; lower the whole character so the lowest ankle
  reaches its target; two-bone IK on each leg with the pole from the original knee direction; aim
  the ankle so its up follows the floor normal. The page says it does not blend foot planting in
  and out over a walk cycle. The current scene lifts feet onto treads and rides the hips on a
  smooth ramp (`lessons/stairs-sized-to-the-path.md`); the pelvis-by-lowest-foot step is the part
  it does not do. Verdict **adopt** as the reference method.
- **Foot contact test.** NVIDIA's Kimodo code marks a foot as planted when its speed is under
  `vel_thres` and its height under `height_thresh` ([kimodo][kimodo]). Verdict **adopt** as the
  basis for steps 1 and 4.
- **Dead blending** ([Holden, 2023-02-25][dead]). At a switch, store the pose and velocity,
  extrapolate the old motion with decaying velocity, and crossfade from that into the new clip with
  a smoothstep weight. The article says this avoids knee pops and floaty motion that offset-based
  blending can cause; a later post covers the experimental node in Unreal 5.3
  ([Holden, 2023-08][dead-ue]). It needs only the current pose, so it
  works with `render(t)` if the scene can evaluate the previous move at the switch time. Code is
  linked from the article; the page states no licence. Verdict **try** for section changes.
- **Beat Alignment Score** ([AIST++ paper][aist]; criticism in [EDGE][edge]). Verdict **try** as
  step 8.
- **Motion matching.** No dedicated three.js library turned up; references are Unity and C++
  projects. Verdict **skip**.
- **`CCDIKSolver`** (installed). Iterative chain solver. Verdict **skip** for legs.

## 4. Asset pipeline

- **glTF Transform** ([github][gltft]). MIT. Library 4.5.1 is used by `tools/assets/strip.mjs`
  (dedup, prune, weld, reorder, quantize, meshopt). The CLI 4.5.1 (2026-09-28) adds `inspect`,
  `validate`, `resample` ("losslessly deduplicating keyframes"), `simplify`, `webp`, `avif`,
  `uastc` and `etc1s` ([CLI docs][gltftcli]). It depends on `gltf-validator` 2.0.0-dev.3.10, so
  `validate` is the Khronos validator. Verdict **adopt**: run `inspect` and `validate` on every GLB
  that `strip.mjs` writes, and `resample` before meshopt.
- **gltfpack** ([docs][gltfpack]). MIT, 1.3.0 (2026-09-25). Quantizes and resamples animations; its
  page recommends native binaries over npm because those have texture compression. Verdict
  **skip**: glTF Transform covers the same steps here.
- **KTX2/Basis** ([KTX-Software][ktx]). Apache-2.0, v5.0.0-rc2 (2026-08-17). glTF Transform's
  `uastc`/`etc1s` need it. Verdict **skip**: the figures carry vertex colours and no large textures.
- **Blender headless.** `blender -b -P script.py` with Blender 5.2.2 (installed, built 2026-10-13).
  Blender is GPL, but files made with it are not covered by the GPL *(from Blender's licence FAQ,
  not re-read today)*. Verdict **try** for batch retarget and bake to glTF, through the Blender Lab
  MCP's `_for_cli` tools or plain scripts.
- **Model sources.** Quaternius (CC0, in use, see `scenes/stage-cover/assets/LICENSE.md`); Kenney
  (CC0, commercial use, no attribution, [support page][kenney]); KayKit (CC0, see
  `docs/stage-cover-research.md`); Poly Pizza (licence per model, shown on each model page). Verdict
  **adopt**. Sketchfab: "Downloading models requires users to be authenticated with a Sketchfab
  account" ([download API][sketchfab]). Verdict **operator**.

## 5. Look and rendering

- **Toon shading and inverted hull** (in use). The hull is one extra draw per mesh and no extra
  full-screen pass. A known weakness is gaps at hard edges where normals are split; pushing out
  along smoothed normals avoids it *(unsourced)*. three 0.186 also ships `ToonOutlinePassNode`, a
  hull outline for `MeshToonMaterial` under the WebGPU renderer only. Verdict **adopt** (keep).
- **Edge detection outlines.** Depth plus normal buffers and a Sobel kernel ([Shehata][shehata];
  [Heckel, 2024-03-26][heckel]; three's `webgl_postprocessing_sobel.html`). Heckel weights the depth
  gradient by 25 because normals alone missed edges. Shehata's surface-ID variant avoids tuning
  thresholds per model ([surface IDs][shehata-ids]; repository MIT, last commit 2022-12-09). It
  needs a normal pass, which is a second scene render. Verdict **try** only if hull outlines break
  up at the cover's camera distance.
- **pmndrs postprocessing pitfalls** ([releases][pprel]):
  - 6.39.5 (2026-09-09) added a fallback when multisampled renderbuffers are missing ([#749][pp749]);
    6.39.3 fixed a depth-format mismatch with MSAA ([#745][pp745]); 6.39.6 (2026-11-01) supports
    three below 0.188. Verdict **adopt** 6.39.6.
  - Bloom with black areas on one GPU and not another was traced to invalid colour values (NaN or
    negative from a wrong normal map), "undefined hardware behaviour" ([#526][pp526],
    [#547][pp547]). SwiftShader will not show it. This is why step 2 reads the float buffer.
  - The library's frame buffers are HalfFloat by default ([getting started][ppstart]).
  - v7 (npm `beta` 7.0.0-beta.16) is the render pipeline redesign ([#419][pp419]), still WebGL.
    The maintainer: postprocessing "will eventually support `WebGPURenderer`, but it's not the focus
    right now" ([#700][pp700], 2025-04-18). Verdict **skip** v7.
- **WebGPU and TSL** ([manual source][webgpu]). The manual says the renderer "is still in an
  experimental state" and can fall back to a WebGL 2 backend. Migrating means importing from
  `three/webgpu`; `ShaderMaterial`, `RawShaderMaterial` and `onBeforeCompile()` are not supported
  and must become node materials in TSL; `EffectComposer` is replaced by `THREE.RenderPipeline`
  ([post-processing page][webgpupp]). For this repo that means rewriting the hull outline and
  dropping pmndrs postprocessing for three's TSL bloom and SMAA nodes. A forum report puts
  `WebGPURenderer` at about twice the CPU cost of `WebGLRenderer` on many-mesh scenes at r183
  *(single source)*. Verdict **skip for now**; revisit when the manual drops "experimental" or
  postprocessing ships WebGPU support.

## 6. Workflow

- **lil-gui** ([github][lilgui]). MIT; 0.21.0 on npm (2025-10-12); 0.17.0 ships inside three at
  `examples/jsm/libs/lil-gui.module.min.js`. A dev page with a t slider, section buttons and
  material controls makes tuning interactive while `render(t)` stays pure. Verdict **adopt**.
- **Tweakpane** ([github][tweakpane]). MIT, 4.0.5 (2024-11-03). Verdict **skip**.
- **Theatre.js** ([github][theatre]). Core Apache-2.0, studio AGPL-3.0-only, 0.7.2 (2024-05-19),
  last commit 2024-04-11. A keyframe editor is useful for camera moves, but the project has gone
  quiet and the studio licence is copyleft. The scene's per-section move and colour lists already
  do the sequencing. Verdict **skip**.
- **CCapture.js** ([release][ccapture]). v2.0.0 (2026-07-27) is a rewrite: WebCodecs MP4 and WebM,
  a `TimeWarp` clock and a `FrameWrap` encoder. Its value is faking time for scenes that read the
  clock. Verdict **skip**.
- **canvas-record** ([github][canvasrec]). MIT, 6.0.1 (2026-11-13). Records a canvas (2D, WebGL,
  WebGPU) to MP4, WebM, MOV, GIF or PNG sequences with WebCodecs, frame by frame. It would encode in
  the page instead of writing a PNG per frame for ffmpeg. Verdict **try** if `anim rec` is slow.
  Entry: `npm install -D -E canvas-record@6.0.1`.
- **mediabunny** ([github][mediabunny]). MPL-2.0, 1.66.2 (2026-11-19). Lower-level muxing. Verdict
  **skip**.
- **Vite** 8.3.8. Hot reload of scene modules on a dev page with the lil-gui t slider, so an edit
  shows at the same t without a rebuild. Verdict **try**. Entry: `npm install -D -E vite@8.3.8`.

[ahuja]: https://github.com/ahujasid/mcp-for-blender
[aist]: https://arxiv.org/pdf/2101.08779
[aistsite]: https://google.github.io/aistplusplus_dataset/factsfigures.html
[bandai]: https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset/blob/master/README.md
[blab]: https://projects.blender.org/lab/blender_mcp
[blab-tools]: https://projects.blender.org/lab/blender_mcp/src/branch/main/readme_tools.rst
[bjs]: https://github.com/BabylonJS/Babylon.js/blob/master/packages/tools/tests/test/playwright/visualizationPlaywright.utils.ts
[canvasrec]: https://github.com/dmnsgn/canvas-record
[ccapture]: https://github.com/spite/ccapture.js/releases/tag/v2.0.0
[cloudai]: https://github.com/CloudAI-X/threejs-skills
[cmu]: http://mocap.cs.cmu.edu/faqs.php
[dead]: https://theorangeduck.com/page/dead-blending
[dead-ue]: https://theorangeduck.com/page/dead-blending-node-unreal-engine
[devtools]: https://chromewebstore.google.com/detail/threejs-devtools/jechbjkglifdaldbdbigibihfaclnkbo
[edge]: https://arxiv.org/pdf/2211.10658
[flip]: https://github.com/NVlabs/flip
[forum-msaa]: https://discourse.threejs.org/t/single-frame-lightning-flashes-on-a-lit-globe-bloom-threshold-x-sliver-triangle-jitter/94341
[gltfpack]: https://meshoptimizer.org/gltf/
[gltft]: https://github.com/donmccurdy/glTF-Transform
[gltftcli]: https://gltf-transform.dev/cli
[heckel]: https://blog.maximeheckel.com/posts/moebius-style-post-processing
[hf]: https://github.com/heygen-com/hyperframes
[kenney]: https://kenney.nl/support
[kimodo]: https://research.nvidia.com/labs/sil/projects/kimodo/docs/_modules/kimodo/motion_rep/feet.html
[ktx]: https://github.com/KhronosGroup/KTX-Software
[lilgui]: https://github.com/georgealways/lil-gui
[lint]: https://github.com/greggman/webgl-lint
[m2m]: https://github.com/Mesh2Motion/mesh2motion-app
[mediabunny]: https://github.com/Vanilagy/mediabunny
[mixamo]: https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775
[needle]: https://needle.tools/needle-inspector-devtools-for-threejs
[odiff]: https://github.com/dmtrKovalenko/odiff
[ozz]: https://guillaumeblanc.github.io/ozz-animation/samples/foot_ik
[pixelmatch]: https://github.com/mapbox/pixelmatch
[pp419]: https://github.com/pmndrs/postprocessing/issues/419
[pp526]: https://github.com/pmndrs/postprocessing/issues/526
[pp547]: https://github.com/pmndrs/postprocessing/issues/547
[pp700]: https://github.com/pmndrs/postprocessing/issues/700
[pp745]: https://github.com/pmndrs/postprocessing/issues/745
[pp749]: https://github.com/pmndrs/postprocessing/issues/749
[pprel]: https://github.com/pmndrs/postprocessing/releases
[ppstart]: https://pmndrs.github.io/postprocessing/manual/getting-started
[pw]: https://playwright.dev/docs/api/class-pageassertions#page-assertions-to-have-screenshot-1
[retarget-forum]: https://discourse.threejs.org/t/fixing-skeletonutils-retarget-and-retargetclip-functions/65149
[rokoko]: https://github.com/Rokoko/rokoko-studio-live-blender
[shehata]: https://omar-shehata.medium.com/how-to-render-outlines-in-webgl-8253c14724f9
[shehata-ids]: https://omar-shehata.medium.com/better-outline-rendering-using-surface-ids-with-webgl-e13cdab1fd94
[sketchfab]: https://sketchfab.com/developers/download-api
[spector]: https://github.com/BabylonJS/Spector.js
[ssim]: https://github.com/obartra/ssim
[statsgl]: https://github.com/RenaudRohlinger/stats-gl
[theatre]: https://github.com/theatre-js/theatre
[tweakpane]: https://github.com/cocopon/tweakpane
[ual1]: https://quaternius.com/packs/universalanimationlibrary.html
[ual2]: https://quaternius.com/packs/universalanimationlibrary2.html
[upf]: https://github.com/upf-gti/retargeting-threejs
[webgpu]: https://github.com/mrdoob/three.js/blob/dev/manual/pages/webgpurenderer.html
[webgpupp]: https://github.com/mrdoob/three.js/blob/dev/manual/pages/webgpu-postprocessing.html
