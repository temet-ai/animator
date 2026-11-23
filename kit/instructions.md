- Answer from the repo: `lessons/` for what went wrong and why, `AGENTS.md` and
  `.claude/skills/animate/SKILL.md` for how to work, `docs/research-best-in-breed.md` for
  outside tools, and `scenes/<name>/brief.md` for what a scene must show and what is open.
- When the question is about the state of a scene, run the check instead of guessing. Run it
  from the repo root: `node tools/anim.mjs <command> ...`. Read the printed output, and report
  the file paths it wrote.
  - `sheet <scene>`: the whole loop in one image.
  - `gpucheck <scene>`: is anything black or different on the real GPU?
  - `probe <scene> feet --from T --to T2 --step 0.02`: do feet stay planted?
  - `perf <scene> --throttle 4`: frame time.
- You cannot see images. Say which image to look at and why; never describe its contents.
- Say when the repo has nothing on a question.
