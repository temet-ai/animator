The chase scene still fails review. There is a new full black frame at 11.40 s, the warp-to-city change is still a solid cream frame, and three of the four city shots I checked are either unreadable or missing the hero. I looked at the sheet, the deutan copy, the transitions strip, the 390 px poster and single 640×360 frames at 2.5, 7.5, 13, 22.5, 25, 27, 29 and 29.9 s. I had no recording, so I couldn't check the near-miss timing, sudden jumps between frames or feet-style contact problems like ships passing through each other in motion.

**Findings, most important first**

1. **The 11.40 s frame is completely black** (`chase-transitions.png`, row 1, first frame). This is new. The frames on both sides of it show a picture, so it looks like a camera cut that renders nothing. A black frame inside the asteroid section is the worst kind of fault. I can't tell how long it lasts without a recording.

2. **Section changes and the loop seam still have washes.**
   - **Warp to city:** 18.00 s is still one plain cream frame, with no amber haze and no towers coming out of it.
   - **Loop seam:** 29.60 s is an orange wash and 29.80 s is cream with almost nothing visible. That is about 0.4 s against the brief's 0.3 s.
   - **Seam framing:** 29.40 s is the city canyon, 29.60 s is a hero close-up on orange, and 0.00 s is a high three-quarter view. These are cuts, not the camera swing back to the opening framing that the brief asks for.
   - **Into the warp:** 12.00 s puts the planet into the asteroid field in a single frame, with no lead-in.

3. **Three of the four city shots I checked fail as pictures.**
   - **22.50 s** (sheet, and `chase-640x360-22.5.png`): the camera sits right under the hero's belly. The frame is a brown box with a blue rim, and you can't tell it is a ship. The brief's "hero flies over the camera" needs the ship to pass, not to fill the lens.
   - **28.13 s:** the frame is blown out. A large cream-white blur and an orange square fill most of it, as if the camera is inside or against a tower. The brief's wide shot of the city and the sun is missing.
   - **29.00 s** (`chase-640x360-29.png`): the top third of the frame is a dark brown sky with a flat blue slab lying across the tops of the towers. The brief asks for an amber-to-cream sky, and the slab reads as a solid object.
   - **24.38 s:** the side track cuts the hero off at the right edge.

4. **The engine plume is still wrong.**
   - **25.00 s** (`chase-640x360-25.png`): the blue plume points sideways out of the right wing instead of out the back. This is new.
   - **13.13 s:** the plume is still a solid pale-blue column running to the bottom of the frame.

5. **The pursuers still fly level with the hero and pass through it.**
   - **Overlaps:** at 0.00, 2.5 and 29.9 s the pursuers' hulls and wings run into the hero's hull. In 29.9 s the right-hand pursuer goes straight through it. The brief puts them 14–26 m behind.
   - **Colour:** their hulls read as dark navy, not warm charcoal #2a2420 (7.5 s, 2.5 s). The brief says "no blue anywhere" on the pursuers.

6. **The hero is too small in the warp.** It is about a twelfth of the frame width at 13.13 s and about a ninth at 15.00 s. The brief asks for at least a sixth whenever the hero is the subject.

7. **The warp's planet problems remain.**
   - **Lilac sky:** at 17.80 s the sky turns lilac-purple, one frame after it was pale blue at 17.60 s. That is a jump between two frames, and it comes close to the banned navy-and-purple look.
   - **Streaks over the planet:** at 16.88 s a white streak crosses the planet's face, and stars show on it at 15.00 s.
   - **The planet:** it now has bands and a ring, but it is still a code sphere, not one of the planet models.

8. **Some brief shots are still missing.**
   - **0–3 s:** the brief asks for a low front three-quarter, with the camera ahead of the hero looking back. What's there is a high view from behind and above.
   - **9.38 and 11.25 s:** these are meant to be a wide overhead shot with small figures. Instead the pursuers are large in the foreground.
   - **Warp side flyby:** 16.88 s is a view from behind the hero, not a side flyby across the planet's face.

9. **The city is still code boxes with random windows** (18.75–29 s).
   - **Windows:** cream, amber and blue specks with no rows or floors. They smear into noise on faces seen at an angle (18.75 s on the right, 29.00 s on the right, 18.20–18.60 s).
   - **Street:** still the stock amber grid.
   - **Sun:** there is no low banded sun.

10. **Space is still warm brown, not dark.** In the deutan copy it is olive for the whole 12 s, and the rocks show little blue rim light.

11. **The hero still isn't cream.** In the asteroids the top of the hull is blue and lilac-grey (2.5 s, 29.9 s). In the city it is tan or orange from behind (25 s).

12. **Small screen (390 px poster).** The hero is about 85 px wide, roughly a fifth of the frame, and reads well. The pursuers are thin dark slivers against the dark brown sky and nearly disappear. The upper pursuer's nose runs into the hero's cockpit.

13. **Colour-blind check.** In the deutan sheet, blue still stands apart from amber and cream, and light still stands apart from dark, in all three sections. The colour problems are the ones above: the lilac at 17.80 s and the olive-brown space.

14. **The GPU check is still stale.** The `gpucheck-*` files are from 11:10, and these frames were made between 11:39 and 11:47. No GPU result covers this version, and with a black frame at 11.40 s that matters (`lessons/black-frame-on-nvidia.md`).

**Previous review's findings**
- **Fixed:**
  - 3: `POSTER_T` is now 2.5, and the hero is large enough in the poster.
  - 5: there is no rock on the hero's tail at 12.2 s.
- **Partly fixed:**
  - 1: 0.00 s now shows a picture and the warp shows streaks from 12.20 s, but 18.00 s is still cream and the seam wash runs about 0.4 s.
  - 2: the camera now changes shot within the asteroid and city sections, but the shots listed in finding 8 are still missing and the seam is a cut.
  - 4: the hero is big enough in the asteroid section and the pursuers now appear in the city, but they still fly level and overlap the hero.
  - 10: the 390 px poster is now checked, but the pursuers don't read in it.
- **Not fixed:** 6, 7, 8, 9, 11 and 13.
- **New:** the black frame at 11.40 s, the camera inside the hero at 22.50 s, the blown-out 28.13 s, the blue slab and brown city sky at 29 s, the sideways plume at 25 s, and the navy pursuers.

REVISE
