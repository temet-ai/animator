# Lessons

One file per thing that went wrong while making an animation. Each one gives the symptom as it was
seen, the cause, the fix, and the check that catches it now. Read them all before starting a scene.
A new failure gets a new file with the same headings. If no check would have caught it, say so,
and build that check into `tools/anim.mjs`.

| Lesson | Caught by |
|---|---|
| [black-frame-on-nvidia](black-frame-on-nvidia.md) | `anim gpucheck` |
| [made-figures-not-code-shapes](made-figures-not-code-shapes.md) | looking at a close-up still |
| [use-the-clip-not-ik-posture](use-the-clip-not-ik-posture.md) | looking at a close-up still |
| [stairs-sized-to-the-path](stairs-sized-to-the-path.md) | `anim motion` (planted heights), `anim rec --view` on the flight |
| [one-move-forever](one-move-forever.md) | `anim sheet` over the whole loop |
| [one-light-colour](one-light-colour.md) | `anim sheet`, then `anim cvd` |
| [fit-the-walk-to-the-beat](fit-the-walk-to-the-beat.md) | `anim motion` |
| [trust-a-trace-over-a-detector](trust-a-trace-over-a-detector.md) | `anim probe` |
| [ships-fly-sideways](ships-fly-sideways.md) | `anim physics` (nose against velocity) |
| [how-dawid-reviews](how-dawid-reviews.md) | (how to work) |
