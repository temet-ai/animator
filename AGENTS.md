# animator

Make real-time three.js animations for Dawid's sites, and check them frame by frame before he
sees them. Each scene lives in `scenes/<name>/`. `tools/anim.mjs` (`npm run anim -- <command>`)
makes stills, recordings, contact sheets, GPU comparisons, frame times and probes of any scene.
`lessons/` holds every mistake made so far and the check that now catches it.

Sessions here improve the scenes, the tools and the skills alike. A failure Dawid has to point
out means a check is missing. Add it to `tools/anim.mjs` and write a lesson.

## Before you start

1. Read `lessons/` in full. It is short.
2. Read `.claude/skills/animate/SKILL.md`, the work loop.
3. `docs/roadmap.md` is what to build next, ranked. `docs/research-best-in-breed.md` lists outside tools and techniques, with a verdict on each.
   Check it before building anything yourself.

## The scene contract

`lib/contract.ts`. A scene exports `LOOP`, optionally `BEAT`, `POSTER_T` and `load(base)`, and
`create(canvas, opts)`, which returns `render(t)`, `resize`, `dispose`, and optionally `stats`,
`probe(name)` and `lower`.

`render(t)` draws the frame for time t from t alone. No `mixer.update(dt)`, no carried state, no
`Math.random()` at render time: seed random numbers once at create. Every tool relies on this.

## Commands

```
npm run anim -- shoot <scene> -t 10,20 -s 1440x810 [--gpu] [--small] [--view JSON]
npm run anim -- rec <scene> --from 27 --secs 12 [--fps 30]
npm run anim -- sheet <scene> [--n 16]             # the whole loop in one image
npm run anim -- gpucheck <scene> [-t ...]          # software vs the real GPU
npm run anim -- perf <scene> --throttle 4 [--small]
npm run anim -- probe <scene> feet --from 10 --to 11 --step 0.02
npm run anim -- page <url> [--gpu] [--reduced] [--nogl]
npm run anim -- cvd <png...>                       # red-green colour-blind versions
npm run anim -- sync <scene> [--to DIR]            # copy into the site that uses it
node tools/assets/strip.mjs in.glb out.glb --keep 'Walk$|Jump$'
node tools/assets/inspect.mjs model.glb            # how it is coloured: materials, atlas swatches
npm run anim -- models a.glb b.glb -q "which..."     # see candidate models
npm run anim -- status <scene>                     # review running? verdict? changed since?
tools/rounds.sh <scene> 4 [--resume]               # kit rounds with one investigator (--continue); stops when majors stop falling
```

Output goes to `.anim/<scene>/out/`, which git ignores. A review clip worth keeping goes in
`scenes/<scene>/reviews/`.

## Library and recolouring

`library/*/INDEX.md` lists CC0 models. `lib/recolor.ts` recolours them to a scene's palette.

## Machine

- Chrome is `/usr/bin/google-chrome-stable`; set `CHROME` to use another.
- `--gpu` uses the desktop's RTX 2080 SUPER through ANGLE on Vulkan, as Dawid's Chrome does.
- Without `--gpu` the runs use SwiftShader: the same pixels on every machine, slow, and blind to
  driver bugs.
- ffmpeg is on PATH.

## Where scenes are used

`scenes/<name>/scene.json` names the live copy. The stage cover lives in temet-ai at
`site/preview/app/components/stage/`, live on temet.ai since 23 November. Changes go on a new draft branch there. temet-ai's
deploy rules apply there: push to a branch, preview with
`scripts/deploy --ref <branch>`, never deploy production from here.

## Showing work to Dawid

- Read `~/.claude/taste/dawid.md` and `lessons/how-dawid-reviews.md`.
- Have the `animation-reviewer` agent review it first.
- Then send the clip, the contact sheet and the preview link. Say what is still wrong.
- Times in SAST.
