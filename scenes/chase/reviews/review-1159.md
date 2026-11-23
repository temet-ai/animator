Chase still fails review. The full black frame at 11.40 s is still there. Most of the previous review's findings are not fixed, and two new frames show the hero cut off by the frame edge.

I read the sheet, the deutan and protan copies, the transitions strip and the 390 px poster. I also read single frames at 22.5 s and the GPU frame at 13.13 s. There was no recording, so I couldn't check the near-miss timing (3.2, 6.8 and 9.5 s), jumps between frames, or ships passing through each other in motion.

**Findings, most important first**

1. **Full black frame at 11.40 s.** This is `chase-transitions.png`, row 1, first frame. It is still there, and the frames on both sides show a picture. The GPU check can't clear it, for two reasons:
   - The `gpucheck-*` files were written at 11:54:34–44, but `entry.ts` was changed at 11:54:56. No GPU result covers the code these frames came from.
   - The GPU check does not sample 11.40 s at all.

2. **Section changes and the loop seam are still washes and cuts.**
   - **Warp to city, 18.00 s** (transitions, row 2): still one flat cream frame with the windows showing through. There is no amber haze and no towers coming out of it.
   - **Loop seam:**
     - At 29.60 s there is an orange wash, and at 29.80 s a cream frame with the hero barely visible. That is about 0.4 s of wash, and the brief allows 0.3 s.
     - The framing goes canyon (29.40) → hero close-up on orange (29.60) → wash (29.80) → high view from behind (0.00). The brief asks for a camera swing back to the opening framing, so this is still a cut.
   - **Into the warp:** the planet appears in the asteroid field between 11.80 s and 12.00 s, in one frame. The streaks only start at 12.20 s.

3. **City shots still fail as pictures.**
   - **28.13 s** (sheet): still blown out, with a cream-white blur and an orange square, as if the camera is inside or against a tower. The brief's wide shot of the city and the sun is still missing.
   - **22.50 s** (`chase-640x360-22.5.png`): the ship now reads, which is an improvement. But the camera looks down at the hero against a tower face that fills the frame like a floor. That is not "a low pass at street level, hero flies over the camera". The blue plume comes out of the left wing, sideways, not out of the tail.
   - **24.38 s:** the hero is still cut off at the right edge.
   - **26.25 s** (new): the hero is a huge close-up cut off at the bottom and right edges, and the camera is nearly in its hull.
   - **7.50 s** (new): the hero is cut off in the bottom-right corner, behind a white glow ball.

4. **The engine plume is still wrong.** At 13.13 s (sheet and `gpucheck-13.13-gpu.png`) it is a solid pale-blue column running to the bottom of the frame. At 20.63 s it is a long solid cone, and at 22.50 s it points sideways out of the wing (finding 3).

5. **The pursuers still touch the hero.**
   - **0.00–0.60 s** (transitions, row 3): a pursuer's wing lines run into the hero's hull.
   - **390 px poster:** the upper pursuer's nose still runs into the hero's cockpit.
   - **Distance:** the brief puts them 14–26 m behind, and these frames read as level with the hero.
   - **Colour:** the hulls now read warm brown, not navy, so the colour part of the old finding is fixed.

6. **Streaks and stars still show over the planet.**
   - **13.13 s** (GPU frame): white streaks run across the planet's face. The brief says "never over it".
   - **16.88 s:** a white streak crosses the planet.
   - **17.80 s** (transitions, row 2): the sky behind the ring turns lilac-purple, one frame after it was pale blue at 17.60 s. It is close to the banned navy-and-purple look, and it is a jump between two frames.
   - The planet is still a code sphere.

7. **Some brief shots are still missing.**
   - **0–3 s and the poster:** the brief asks for a low front three-quarter, with the camera ahead of the hero looking back. What's there is a high view from behind and above (0.00, 1.88, poster).
   - **9.38 and 11.25 s:** these should be a wide overhead shot with small figures. Instead the pursuers are big in the foreground and the hero is small.
   - **15.00 s:** this is now a side view, but the hero flies beside the planet, not across its face.
   - **City pursuers:** after 18 s they show only at 26.25 s.

8. **Hero size in the warp.** At 13.13 s the hero is still about a twelfth of the frame width, and the brief asks for a sixth. 15.00 s is close to a sixth now.

9. **The hero still isn't cream.** In the asteroid section it reads blue and lilac-grey on top (0.00, 3.75 s, poster), with cream only on one wing. In the city it reads tan from behind (18.75 s, 20.63 s).

10. **The city is still code boxes with random windows** (18.75–29.4 s).
    - **Windows:** amber, blue and cream specks with no rows or floors. They turn to noise on faces seen at an angle (18.20–18.60 s, 24.38 s).
    - **Street:** still the stock amber grid.
    - **Sun:** 29.40 s has a pale glow at the end of the canyon, but no banded sun.

11. **Space is darker now, but still warm brown, not dark.** It reads olive in the deutan copy for the whole 12 s, and the blue rim on the rocks is hard to see.

12. **Small screen (390 px poster).** The hero is about 70 px wide, roughly a fifth of the frame, and it reads. The pursuers are brown slivers that nearly disappear into the brown sky, and one runs into the hero (finding 5).

13. **Colour-blind check.** In the deutan and protan sheets, blue still stands apart from amber and cream, and light from dark, in all three sections. There is no teal. The only colour problem is the lilac at 17.80 s.

**Previous review's findings**
- **Fixed:**
  - 5 (colour): the pursuers are no longer navy.
  - 14: a GPU check has been run. It is still about 12 s older than the last edit, so it doesn't count yet.
- **Partly fixed:**
  - 3: 22.50 s now reads as a ship, but it is the wrong shot and has a sideways plume.
  - 6: the hero is big enough at 15.00 s, but not at 13.13 s.
  - 8: 15.00 s is now a side view, but the hero doesn't cross the planet's face.
  - 10: space is darker, but still brown.
- **Not fixed:**
  - 1: the black frame at 11.40 s.
  - 2: the 18.00 s wash, the 0.4 s seam wash, the seam cuts and the planet popping in at 12.00 s.
  - 3: 28.13 s still blown out, the hero still cut off at 24.38 s.
  - 4: the plume.
  - 5: the overlaps.
  - 7: lilac at 17.80 s, streaks over the planet, the code sphere.
  - 9: the city.
  - 11: the hero's colour.
  - 12: the pursuers in the poster.
- **New:** the hero cut off by the frame edge at 7.50 s and 26.25 s, and the sideways plume now at 22.50 s.

REVISE
