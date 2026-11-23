# Chase review: REVISE

All four images were made between 12:12:02 and 12:12:18 SAST, after the last edit to `entry.ts` at 12:10:58, so they show the current code. The GPU check outputs are from 12:11:43–12:11:44 SAST, also after that edit. There was no recording, so I could not check the near-miss times or snapping between frames.

## Findings

1. **[major] The poster still fails, and it has to pass first.**
   - At 1.88 s the camera is high and behind, looking down on the hero's back. The brief asks for a low front three-quarter, with the camera ahead of the hero looking back.
   - The hero is still blue and lavender-grey with one cream wing.
   - Images: `chase-390-poster.png` and `chase-sheet-0-30.png`, 1.88 s.

2. **[major] The hero's hull is still not cream.**
   - In `chase-sheet-0-30.png` it is blue and grey at 0.00, 1.88, 3.75 and 22.50 s, and grey and tan at 18.75 and 20.63 s.
   - In `chase-transitions.png` it is lavender-grey at 0.00 to 0.60 s.
   - The notes agree that this is not fixed.

3. **[major] The frame edge cuts off the hero.**
   - `chase-sheet-0-30.png`: at 7.50 s it is huge at the bottom right, behind a white glow ball. At 24.38 s it is cut by the right edge. At 26.25 s it is a close-up cut at the bottom and right.
   - `chase-transitions.png`: at 11.80, 12.00, 12.20 and 12.40 s it is cut by the bottom edge.

4. **[major] The planet appears in one frame.** There is no planet at 11.80 s, and the full planet and ring are there at 12.00 s. The streaks only start at 12.40 s, and they come out of the stars, not the rocks. The brief asks for the rocks to stretch into streaks on screen.
   - Image: `chase-transitions.png`, row 1.

5. **[major] The change from warp to city is not shown.**
   - At 16.88 s the planet sits in a blue sky. At 17.40 s the canyon is already complete, with crisp windows.
   - No frame shows the planet shrinking, amber haze thickening, or towers coming out of haze.
   - Images: `chase-sheet-0-30.png` at 16.88 s; `chase-transitions.png`, row 2.

6. **[major] Shots from the brief are still missing.** Image: `chase-sheet-0-30.png`, unless another image is named.
   - 0–3 s: there is no low front three-quarter (finding 1).
   - 9.38 and 11.25 s: the pursuers are huge in the foreground. The brief asks for a wide overhead shot with all the ships small.
   - 15.00 s: the hero flies beside the planet, not across its face.
   - 22.50 s: the camera looks down on the hero against a tower face. There is no street-level pass with the hero flying over the camera.
   - The pursuers appear in the city only at 26.25 s and at 29.60 s (`chase-transitions.png`).
   - 28–30 s: the wide shot now exists at 28.13 s, but the hero is not visible in it. By 29.40 s the camera is back down in the canyon (`chase-transitions.png`, row 3). The camera never eases back to the opening framing, so 29.60 s (canyon) and 0.00 s (space) are different framings. The seam is hidden by a white flash, not made by a camera move.

7. **[major] The city is still code boxes with confetti windows.**
   - The windows are scattered amber, blue and cream specks with no rows or floors. You can see this at 18.75–26.25 s and on the towers at 28.13 s.
   - The street is a stock amber grid.
   - At 28.13 s the towers are plain boxes, and a dark block cuts into the bottom-left corner.
   - Images: `chase-sheet-0-30.png`; `chase-transitions.png`, rows 2 and 3.

8. **[major] Streaks still cross the planet, and the planet is still a code sphere.** White lines cross the ring and the sky behind the planet at 13.13 s. At 16.88 s a white streak runs into the ring and the planet.
   - Image: `chase-sheet-0-30.png`.

9. **[major] The hero is too small in the warp.**
   - At 13.13 s it is about a twelfth of the frame width, and at 16.88 s about a tenth. The brief asks for at least a sixth.
   - At 15.00 s it is about a sixth, so that frame passes.
   - Image: `chase-sheet-0-30.png`.

10. **[major] At 390 px the pursuers don't read as ships.** They are thin brown slivers against brown space and look like debris. The hero reads.
    - Image: `chase-390-poster.png`.

11. **[polish] The engine plume is still a long pale-blue cone.** At 13.13 s it runs to the bottom edge. At 16.88 s and at 12.60 s it is a shorter column.
    - Images: `chase-sheet-0-30.png`; `chase-transitions.png`.

12. **[polish] Space is warm brown, not dark.** In the deutan copy it is olive. The blue rim light on the rocks is hard to see.
    - Images: `chase-sheet-0-30.png` and `-deutan.png`, 0.00–11.25 s.

13. **[polish] A rock still touches the hero in the poster.** It sits just above and right of the cockpit, at about (262, 95) in the 390 px image.
    - Image: `chase-390-poster.png`.

14. **[polish] I can't confirm the seam flash is under 0.3 s.** Only 29.80 s is washed out, so it lasts between 0.2 and 0.4 s.
    - Image: `chase-transitions.png`, row 3.

**Colour (deutan sheet): passes.** Blue stays apart from amber and cream in every section, and light stays apart from dark. There is no teal, and no navy with purple. The 28.13 s frame turns all yellow in the deutan copy, but it is meant to be one warm tone, so nothing is lost.

## The previous review's findings

- **Fixed:**
  - 1 (blocker): the frame at 28.13 s is no longer blown out. It now shows a wide view of the city with a banded sun.
  - 12: the GPU check now postdates the code.
  - 8: the city now has a banded sun; the rest of 8 stands.
- **Partly fixed:**
  - 7: the 28–30 s wide shot exists but doesn't hold through to the seam (finding 6).
  - 4: the cut-off hero at 29.40 s is gone, but the cut-offs at 12.40 s and elsewhere remain (finding 3).
- **Not fixed:** 2, 3, 5, 6, 9, 10, 11, 13, 14, 15 and 16.

The notes dispute nothing.

blockers 0, majors 10, polish 4

REVISE
