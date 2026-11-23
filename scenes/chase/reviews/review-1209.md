# Chase review: REVISE

All four images were rendered between 12:06:17 and 12:06:33 SAST, after the last edit to `entry.ts` at 12:05:07, so they show the current code. There was no recording, so I could not check the near-miss times (3.2, 6.8 and 9.5 s), whether frames snap, or whether ships pass through each other while moving. The protan sheet was not in this round's set, so the colour check uses the deutan sheet only.

## Findings

1. **[blocker] The frame at 28.13 s is still blown out.** It shows a cream-white blur and a blurred amber square, with the camera against or inside a tower. The brief's wide shot of the city and the sun is not there.
   - Image: `chase-sheet-0-30.png`, 28.13 s.

2. **[major] The poster still fails, and it has to pass before anything else.**
   - The camera is high and behind, looking down on the hero's back. The brief asks for a low front three-quarter, with the camera ahead of the hero looking back.
   - The hero reads blue and grey with one cream wing, not a cream hull.
   - Images: `chase-390-poster.png` and `chase-sheet-0-30.png`, 1.88 s.

3. **[major] The hero is not cream anywhere in the loop.**
   - In the asteroid section it is blue and grey on top (0.00, 1.88 and 3.75 s).
   - From behind in the city it is grey and tan (18.75 and 20.63 s).
   - At 22.50 s it is blue and grey.
   - Image: `chase-sheet-0-30.png`.

4. **[major] The frame edge cuts off the hero.**
   - `chase-sheet-0-30.png`: at 7.50 s, bottom right behind a white glow ball; at 24.38 s, the right edge; at 26.25 s, a huge close-up cut at the bottom and right.
   - `chase-transitions.png`: at 11.80, 12.00 and 12.20 s, the bottom edge; at 29.40 s, a close-up cut at the bottom.

5. **[major] The planet pops into the asteroid field in one frame.** There is no planet at 11.80 s, and the full planet and ring are there at 12.00 s. Streaks only start at 12.40 s, and they come out of the stars, not out of the rocks. The brief asks for the rocks to stretch into streaks as speed rises, on screen.
   - Image: `chase-transitions.png`, row 1.

6. **[major] The change from warp to city is not shown and has no haze.**
   - At 16.88 s the planet sits in a blue sky. By 17.40 s the canyon is already fully there, with crisp windows and no amber haze. Nothing between 17.40 and 18.60 s shows towers coming out of haze, and no image shows the planet shrinking.
   - The real change now happens before 17.40 s, outside the transition row, which is set at 18 s by `SECTIONS`.
   - Images: `chase-transitions.png` row 2; `chase-sheet-0-30.png` at 16.88 and 18.75 s.

7. **[major] Shots from the brief are still missing.** Image: `chase-sheet-0-30.png`.
   - 0–3 s: there is no low front three-quarter (finding 2).
   - 9.38 and 11.25 s: the pursuers are huge in the foreground and the hero is a speck. The brief asks for a wide overhead shot with all the ships small.
   - 15.00 s: the hero flies beside the planet, not across its face.
   - 22.50 s: the camera looks down on the hero against a tower face, with the engine glow off its left wing. The brief asks for a street-level pass with the hero flying over the camera.
   - City pursuers: they appear only at 26.25 s.
   - 28–30 s: the wide shot of the city and the sun is missing (finding 1).

8. **[major] The city is still code boxes with confetti windows.**
   - The windows are amber, blue and cream specks with no rows or floors.
   - The street is a stock amber grid.
   - There is no banded sun.
   - Images: `chase-sheet-0-30.png` 18.75–26.25 s; `chase-transitions.png` rows 2 and 3.

9. **[major] Streaks still cross the planet, and the planet is still a code sphere.** White lines cross the ring at 13.13 s, and at 16.88 s a white streak runs into the planet and ring.
   - Image: `chase-sheet-0-30.png`.

10. **[major] The hero is too small in the warp.** At 13.13 and 15.00 s it is about a twelfth of the frame width. The brief asks for at least a sixth.
    - Image: `chase-sheet-0-30.png`.

11. **[major] At 390 px the pursuers are hard to read.** The hero reads at about 75 px wide. The three pursuers are thin brown slivers against brown space and read as debris, not ships.
    - Image: `chase-390-poster.png`.

12. **[major] The GPU check is older than the code.** The newest `gpucheck-*` files are from 11:59:52 SAST, and `entry.ts` changed at 12:05:07. Nothing proves the current build doesn't go black on the desktop GPU.

13. **[polish] The engine plume is still a long pale-blue cone at 13.13 s.** It runs from the hero to the bottom edge of the frame. At 16.88 s it is shorter but still a column.
    - Image: `chase-sheet-0-30.png`.

14. **[polish] Space is warm brown, not dark.** In the deutan copy it reads olive for the whole first 12 s, and the blue rim light on the rocks is barely visible.
    - Images: `chase-sheet-0-30.png` and `-deutan.png`, 0.00–11.25 s.

15. **[polish] A rock touches the hero's upper-left edge in the poster.** It sits at about (330, 140) in the 640 px still.
    - Images: `chase-640x360-2.5.png`, `chase-390-poster.png`.

16. **[polish] The loop seam.**
    - Only 29.80 s is washed out, so the pulse lasts between 0.2 and 0.4 s. I can't confirm it is under 0.3 s.
    - The 29.60 s framing roughly matches 0.00 s, but the hero is small there and not clearly the subject.
    - Image: `chase-transitions.png`, row 3.

**Colour (deutan sheet): passes.** Blue stays apart from amber and cream in every section, and light stays apart from dark. There is no teal, and no navy with purple.

## The previous review's findings

- **Fixed:**
  - 2: the cream wash at 18.00 s is gone.
  - 9: the lilac at 17.80 s is gone.
- **Partly fixed:**
  - 1: pursuers and tracers no longer touch the hero. The camera angle and the hull colour still fail (findings 2 and 3), and a rock touches the hero (finding 15).
  - 3: one washed frame instead of two, and the framing at 29.60 s now roughly matches 0.00 s.
  - 7: the plume at 20.63 s is now a glow; 13.13 s is still a column.
  - 16: the pursuers no longer touch the hero, but they are still slivers.
- **Not fixed:** 4, 5, 6, 8, 10, 11, 12, 13, 14 and 15.
- **New:** the warp-to-city change now happens before 17.40 s with no haze, and the transition row at 18 s no longer shows it (finding 6). The hero is also cut off at 12.20 and 29.40 s.

The builder's notes dispute nothing. They say the pursuers were moved "to the right" of the hero, but in `chase-640x360-2.5.png` they are on its left on screen. They no longer overlap it either way.

blockers 1, majors 11, polish 4

REVISE
