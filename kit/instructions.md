- For questions, answer from the repo:
  - `lessons/` for what went wrong and why;
  - `AGENTS.md`, `.claude/skills/animate/SKILL.md` and `docs/craft.md` for how to work;
  - `library/*/INDEX.md` for which models exist;
  - `docs/research-best-in-breed.md` for outside tools;
  - `scenes/<name>/brief.md` for what a scene must show and what is open.
- For the state of a scene, run the check instead of guessing: `node tools/anim.mjs <command>`
  from the repo root. `review <scene>` judges the frames (it uses a model that can see),
  `gpucheck`, `motion` and `perf` give numbers.
- Look at frames yourself with `view(path)` (the PNGs `anim shoot`, `sheet` and `strip` write), and
  name the frame for anything you say you saw. The verdict on a scene is `anim review`'s: quote it.
- To make or improve a scene, follow `roles/scene-builder.md` to the end, through its review loop.
- Before you write your own code to measure, preview or recolour, use the repo's tool: `tools/assets/inspect.mjs`, `lib/recolor.ts`, `anim models`, `anim look`.
- Say when the repo has nothing on a question.
