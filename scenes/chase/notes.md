# Chase notes, round after the 12:19 REVISE

Chosen: motion 1 (no probes), motion 6 (flashes 9.2 s, 10.5 s), plume (composition 11, look 8), physics fails (pursuers touching, 38 g, bank). Left for later: composition 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13; look 1-7, 9, 10; motion 3, 4, 5.

Changed (scenes/chase/entry.ts):
- Added probe("actors") and probe("camera") with 12 named shots (lib/probes.ts). `anim physics chase` now runs.
- Pursuers: dropped the tOfZ lookup (it made them accelerate 37-40 g when the speed fell); they now share the hero's path with a z offset. Spread PX/PY so pursuer0/2 no longer touch (was 18.4 s). Radius 3. Result: max acceleration 10.1 g (the warp ramp), no TOUCH line.
- Speed ramps lengthened (12.2-15.0 up, 15.8-18.4 down) so the hero's peak was 14.5 g, now 10.1 g.
- Hero yaws into its turn (rotation order YXZ).
- Engine core sphere: smaller (0.12u), glow colour not white; bloom threshold 0.78 to 0.9. `anim timing chase`: blank/washed-out 0.00 s (was 0.13 s, runs at 9.20 and 10.47 s): the flashes were bloom on the plume. Section 1 has 4 shots, 2 has 3, 3 has 6.
- Not fixed: physics still says "banks against the turn" in ~40% of turning frames with either sign of bank (tried both), and "camera jerks" at 10.90, 12.40, 17.00 s. Cause not found.
- Disputed: "hero teleports at 29.77 s" is the loop wrap, hidden by the flash at 29.6-29.9 s (FLASH, WRAP in entry.ts).
- Shot .anim/chase/out/chase-640x360-2.5.png: anim look cannot tell the engine from a hull part and says a rock sits at the hero's upper right (finding 13 still open).
