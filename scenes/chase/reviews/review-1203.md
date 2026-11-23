I've checked every image, so here is the review.

# Chase review: REVISE

The black frame at 11.40 s is gone. That is the only finding from the last review that is fully fixed. The section changes still wash out or cut. The city still has a blown-out frame and the hero cut off by the frame edge. The poster still has a pursuer running into the hero. The poster frame has to pass before anything else does, so this one goes back.

There was no recording, so I couldn't check snaps between frames, the near-miss timing (3.2, 6.8 and 9.5 s) or ships passing through each other in motion. The sheet, transitions and poster were rendered at 12:00:27–12:00:52 SAST, after the last edit to `entry.ts` at 12:00:04, so they show the current code.

## Findings, most important first

1. **The poster frame fails.** Files: `chase-390-poster.png`, `chase-640x360-2.5.png`, and the sheet at 1.88 s.
   - The upper pursuer's tail and tracer lines run into the hero's cockpit.
   - The right-hand pursuer's wing sits against the hero's right flank.
   - The camera is high and behind, looking down. The brief asks for a low front three-quarter, with the camera ahead of the hero looking back.
   - The hero reads blue and grey with one cream wing, not a cream hull.
   - The last edit spread the pursuers wider (`PX` ±12, `PY` 7). On screen they still touch the hero.

2. **The warp-to-city change at 18.00 s is still a flat cream wash.** File: `chase-transitions.png` row 2, and `transitions/010.png`. The windows show through it. There is no amber haze and no towers coming out of it, which the brief asks for. 17.80 s goes straight into it.

3. **The loop seam is still a wash and a cut.** File: `chase-transitions.png` row 3, and `transitions/015.png`, `016.png`.
   - The framing goes canyon (29.40) → hero close-up on a flat orange field with space stars in it (29.60) → cream wash with the hero barely visible (29.80) → high view from behind (0.00). That is three framings in 0.6 s. The brief asks for one camera swing back to the opening framing.
   - The wash covers both 29.60 and 29.80, so it lasts at least 0.4 s. The brief allows 0.3 s.

4. **The frame at 28.13 s is still blown out.** File: `sheet-0-30/015.png`. It shows a cream-white blur and a blurred orange square, as if the camera is against or inside a tower. The brief's wide shot of the city and the sun is missing.

5. **The hero is cut off by the frame edge.**
   - 7.50 s: bottom-right corner, behind a white glow ball.
   - 24.38 s: right edge.
   - 26.25 s: a huge close-up cut off at the bottom and right, with the camera nearly in the hull.
   - 11.80 and 12.00 s (`transitions/002.png`, `003.png`): the bottom edge.

6. **The planet pops into the asteroid field in one frame.** File: `chase-transitions.png` row 1. There is no planet at 11.80 s, and at 12.00 s the full planet and ring are there. Streaks only start at 12.20 s. The brief asks for the rocks stretching into streaks as speed rises, with that stretch shown on screen.

7. **The engine plume is still a long solid column.** File: `sheet-0-30/007.png`, 13.13 s. It is pale blue and runs from the hero to the bottom of the frame. The last edit shrank the cone and its warp stretch, but this frame still shows the column. At 20.63 s it is still a long cone below the hero.

8. **Streaks still cross the planet.** At 13.13 s white and blue lines cross the planet and ring, and at 16.88 s a white streak crosses the planet's face. The brief says never over it. The planet is still a code sphere.

9. **The sky turns lilac at 17.80 s.** File: `chase-transitions.png` row 2. The sky behind the ring goes lilac-purple one frame after pale blue at 17.60 s. It is a jump between two frames and close to the banned navy-and-purple look. The edit to the warp sky (`B.mid` changed to #7fa8f0) did not remove it.

10. **Shots from the brief are still missing.**
    - 0–3 s: no low front three-quarter (finding 1).
    - 9.38 and 11.25 s: the pursuers are big in the foreground and the hero is small. The brief asks for a wide overhead shot with all ships small.
    - 15.00 s: the hero flies beside the planet, not across its face.
    - 22.50 s: the camera looks down at the hero over a tower face. It is not a street-level pass with the hero flying over the camera, and the plume still points out of the left wing.
    - City pursuers: they show only at 26.25 s.

11. **The hero is still too small in the warp.** At 13.13 s it is about a twelfth of the frame width. The brief asks for a sixth.

12. **The city is still code boxes with confetti windows.** Frames 18.75 to 26.25 s, and 18.20 to 18.60 s.
    - The windows are amber, blue and cream specks with no rows or floors, and they turn to noise on faces seen at an angle.
    - The street is the stock amber grid.
    - There is no banded sun; 29.40 s has only a glow at the end of the canyon.

13. **The hero isn't cream.**
    - In the asteroid section and the poster it reads blue and grey on top.
    - From behind in the city (18.75, 20.63 s) it reads tan.

14. **Space is still warm brown, not dark.** It reads olive in the deutan copy for the whole first 12 s, and the blue rim light on the rocks is hard to see.

15. **The GPU check is older than the code again.** The `gpucheck-11.4-*` files are from 11:59:52 SAST and `entry.ts` changed at 12:00:04. The edit only changed colours and sizes, but no GPU result covers the code that is running now.

16. **Small screen (390 px poster).**
    - The hero is about 70 px wide, a fifth of the frame, and it reads.
    - The pursuers are brown slivers that nearly disappear into the brown sky, and one runs into the hero (finding 1).

17. **Colour-blind check (deutan sheet).** It passes:
    - Blue stays apart from amber and cream in all three sections.
    - Light stays apart from dark.
    - There is no teal.
    - The only colour problem is the lilac at 17.80 s (finding 9).

## The previous review's findings

- **Fixed:**
  - 1: the black frame at 11.40 s now shows the picture.
- **Partly fixed:**
  - 4: the plume cone is smaller in code, but 13.13 s still shows a long column.
  - 5: the pursuers are spread wider in code, but they still touch the hero in the poster.
- **Not fixed:**
  - 2: the 18.00 s wash, the seam wash and cuts, and the planet popping in at 12.00 s.
  - 3: 28.13 s is still blown out; the hero is still cut off at 7.50, 24.38 and 26.25 s; 22.50 s is still the wrong shot with a sideways plume.
  - 6: streaks over the planet, the lilac at 17.80 s, the code sphere.
  - 7: the missing shots.
  - 8: the hero's size at 13.13 s.
  - 9: the hero's colour.
  - 10: the city.
  - 11: the brown space.
  - 12: the pursuers in the poster.
- **New:** the hero is cut off at the bottom edge at 11.80 and 12.00 s. The GPU check is again older than the last edit.

REVISE
