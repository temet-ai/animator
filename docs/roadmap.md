# What to build next

Ranked by how much each would have caught the stage cover's failures before Dawid did. Taken from
`docs/research-best-in-breed.md` ("Steps we are missing"), minus what is already built.

Done:
- `anim motion` checks planted feet over the whole loop: slide, sink and float, and the heights
  feet were planted on. It found three things on its first run (see
  `scenes/stage-cover/brief.md`).
- `anim gpucheck` checks 8 times across the loop, so every section is seen on the real GPU.

Next:
1. **Prove each check on a known-bad case.** Add a scene option that brings back each past bug:
   the multisampled HalfFloat composer, old-size stairs, a single move, a single light colour.
   Each check must fail on its bug. Until then a pass means little (see
   `lessons/trust-a-trace-over-a-detector.md`).
2. **The whole loop on the GPU.**
   - Record the full loop with `--gpu` and run ffmpeg `blackdetect` over it.
   - Read the float render target back once per section and fail on NaN, Inf or negative
     values. The postprocessing maintainer traced earlier GPU-only black bloom to these.
   - Run the same sweep on ANGLE's GL path and on the Mac.
3. **A timeline the tool checks.**
   - Each scene reports, through probes, which clip each group plays and the light colours per
     section.
   - `anim` fails when a group keeps one move, or the lights keep one colour, for the whole loop.
   - ffmpeg can also measure hue per frame from pixels alone.
4. **A limit on IK.** Set the most each joint may move away from the clip's pose (degrees), plus
   the most the hips may drop. This catches IK-made postures.
5. **One approved hero still before building.** Show Dawid one frame of the look, with real
   figures, before writing a scene.
6. **Spector.js captures** on SwiftShader and on the GPU, compared whenever `gpucheck` fails. They
   show render target formats and sample counts.
7. **Golden images on SwiftShader.** Use the thresholds three.js and Babylon.js use for their own
   screenshot tests.
8. **A score for steps landing on the beat,** using the standard dance-to-music metric.

Also from the research, worth trying:
- Blender's own MCP server, to run scripts in a background Blender for retargeting and batch
  asset work. Blender 5.2.2 is installed.
- CC0 motion beyond Quaternius: the Universal Animation Library, CMU mocap and Mesh2Motion. Each
  needs retargeting to the rig.
