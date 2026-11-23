# Fitting a walk clip to the beat without sliding feet

A walk clip has its own cycle length and its own stride. Moving the figure along a path at another
speed makes the feet slide. Four numbers fix it, all measured from the clip at load time
(`measureGait` in `scenes/stage-cover/skinned.ts`):

- `cycle`: the clip's length in seconds, which is two steps;
- `speed`: the root's forward speed, from the hips' travel over the clip;
- the time of first heel strike;
- the leg length.

Then for a group walking `rate` beats per step with a stride of `stride` metres:

```
timeScale  = cycle / (2 * BEAT / rate)                  // two steps take 2 BEAT / rate seconds
modelScale = stride * rate / BEAT / (speed * timeScale) // scale the figure so its stride is `stride`
count      = round(pathLength / stride / 2) * 2         // the loop is a whole number of strides
```

Also:
- Cancel the clip's root motion: reset the Body bone's forward offset after `mixer.update(0)`.
  The path moves the figure, not the clip.
- Set clip time from beat time: `time = onBeat + frac(beats / clipBeats) * duration`. Never use
  `mixer.update(dt)`, so `render(t)` stays a pure function of t.

**Check.** `anim probe <scene> feet` over a stride. A planted foot should hold within a few
millimetres for the whole contact.
