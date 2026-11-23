# Ships that fly sideways

**Seen.** "they are not even facing the right directions, they all point in weird directions,
their engine is not even properly done, they shoot somewhere". Dawid paused the chase video.
Seven kit rounds and every review had missed it.

**Cause.** The scene guessed each model's nose from its bounding box. It took the long axis as
the length and the narrow end as the front. Quaternius ships are wider than they are long (the
hero's wingspan is 11.6 m, its hull 4.1 m), so every ship was turned 90° and flew sideways.
Engines and guns, placed by the same guess, pointed across the flight. The physics check passed
because it measured the wrapper object, which did point along the flight, not the model inside it.

**Fix.** Never guess a nose. Look at the model once with `anim models <glb> --top` (axes drawn:
+x red, +y green, +z blue), record it in the pack's `orient.json`, and load it with
`lib/models.ts`. `orient()` turns the nose to -z and marks it for the probe.

**Check.** `anim physics` compares each hero and opponent's real nose with its velocity. It
fails over 20° median off, and fails outright when the nose is unknown. On this chase it
reported 90° off in 100% of moving frames.
