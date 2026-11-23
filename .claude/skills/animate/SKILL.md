---
name: animate
description: The work loop for making or changing a real-time three.js animation in the animator repo - plan from the reference, build to the scene contract, then shoot, sheet, record, probe, GPU-check, colour-blind-check and review before Dawid sees it. Use for any new scene, any change to a scene's motion, look, lights or timing, and before showing an animation.
---

# Making and changing an animation

## 1. Before building

- Read `lessons/` and `docs/research-best-in-breed.md`.
- Get the reference: an image or a clip from Dawid, or one you found and showed him. Write down
  what it shows, in a numbered list in `scenes/<name>/brief.md`:
  - each group of figures, what it does, and how that changes over time;
  - the colours of the lights and how they change;
  - the camera;
  - the tempo.
  "Inspired by" still means matching these.
- Look for made assets before building any in code (`docs/sources.md`). People, animals and
  furniture built from code shapes have been rejected every time.
- State the budget: JS gzipped, assets in KB, frame time on the desktop GPU and at 4x CPU
  throttle.

## 2. Build

- Keep the contract (`lib/contract.ts`): `render(t)` is a pure function of t.
- Put timing in one place: a beat clock (`BEAT`, bars, sections) that every motion and light reads.
- Give `probe(name)` the numbers you will want to check: foot positions, distances between figures,
  heights on stairs.

## 3. Check, in this order, every round

1. `anim sheet <scene>`: the whole loop in one image. Do the sections differ? Is anything frozen,
   clipped, overlapping or off-screen? Read the image; don't skim it.
2. `anim shoot <scene> -t ... --view '...'`: close-ups at the size Dawid zooms to. Check figures'
   hands, feet on the ground, faces, and poses a real person would make.
3. `anim rec <scene>` across a section change and along any path with steps. Look at the frames
   in `<out>.frames/`, not only the mp4.
4. `anim motion <scene>`: planted feet over the whole loop. It fails on a slide or a sink/float over 3 cm, and lists the heights feet were planted on (every stair tread should appear). Use `anim probe` to dig into a failure.
5. `anim gpucheck <scene>` (8 times across the loop) after any change to rendering, materials or effects. Check that the
   GPU line names the NVIDIA card.
6. `anim cvd` on the sheet: do the colours stay apart in deutan and protan?
7. `anim perf <scene> --throttle 4` and `--small`: is it inside the budget?
8. On the real page: sync, build the site and run `anim page <url> --gpu`. Also check `--reduced`
   (still poster plus Play) and `--nogl` (poster, no button).

## 4. Review, then show

- Ask the `animation-reviewer` agent. Give it the sheet, the close-ups, the frames of the
  recording and `scenes/<name>/brief.md`. Fix everything it marks, and run it again.
- Send Dawid the clip and the sheet with one line each, the preview URL, and a plain list of what
  is still wrong.
- When he finds something the checks missed, write a lesson and add a check to `tools/anim.mjs`
  in the same session.
