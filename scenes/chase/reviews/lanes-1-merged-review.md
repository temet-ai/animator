## composition pass

I'm reviewing the composition and colour of the 12:48 SAST images for chase. The scene does not pass: 10 majors and 4 polish.

The images were made after the last edit to `entry.ts` (12:37). They match the ones from the 12:19 round almost exactly. The builder's notes cover probes, pursuer paths and the plume. They do not dispute anything in my pass.

## Findings

1. [major] **The poster still fails, and the brief says it must pass first.** At 0.00 s and 1.88 s the camera is above and behind the hero, looking down on its back. The cockpit and the flat tail plate face the lens. The brief asks for a low front three-quarter view, with the camera ahead of the hero looking back.
   - `chase-390-poster.png`
   - `chase-sheet-0-30.png` at 0.00 s and 1.88 s

2. [major] **The hero is cream only in the opening frames.**
   - 11.40–12.20 s: peach-tan (`chase-transitions.png`, row 1).
   - 22.50 s: grey-white.
   - 24.38 s: lavender-grey with peach trim.
   - Images: `chase-sheet-0-30.png`; `chase-transitions.png`, row 1.

3. [major] **The frame edge cuts off the hero.**
   - 7.50 s: the hero is huge in the bottom-right corner, cut by both edges.
   - 13.13 s: the plume runs out of the bottom of the frame.
   - 24.38 s: the right edge cuts off half the hero.
   - 26.25 s: the hero is cut at the bottom and the right.
   - 11.80–12.60 s and 17.40–17.80 s: the bottom edge cuts the hero.
   - Images: `chase-sheet-0-30.png`; `chase-transitions.png`, rows 1 and 2.

4. [major] **The planet appears in a single frame.** At 11.80 s there is no planet. At 12.00 s the whole planet and its ring are there. The streaks start at 12.40 s and come from the stars. No rock is shown stretching into a streak.
   - `chase-transitions.png`, row 1

5. [major] **The change from warp to city isn't shown.** At 16.88 s the planet is in a clear blue sky. By 17.40 s the canyon is complete, with crisp windows. No frame shows the planet shrinking, the amber haze thickening, or towers coming out of the haze.
   - `chase-sheet-0-30.png` at 16.88 s
   - `chase-transitions.png`, row 2

6. [major] **Shots from the brief are still missing.**
   - 0–3 s: no low front three-quarter view (see finding 1).
   - 9.38 s and 11.25 s: a dark, spiky pursuer seen from below fills the lower foreground. The brief asks for a wide shot from above with all the ships small.
   - 15.00 s: the hero flies to the right of the planet, not across its face.
   - 22.50 s: the camera looks down on the hero. There is no street-level pass with the hero flying over the camera.
   - 28.13 s: the wide shot shows the city and the sun but no hero.
   - 29.40 s: the camera is back down in the canyon and the hero isn't in frame.
   - 29.60 s and 0.00 s are different framings. Only the white frame at 29.80 s hides the seam, where the brief wants a camera move.
   - Images: `chase-sheet-0-30.png`; `chase-transitions.png`, row 3.

7. [major] **The city is still plain code boxes with scattered windows.**
   - The windows are amber, blue and white dashes in no rows, and most are lit.
   - At 28.13 s the towers are plain boxes covered in noise.
   - The street is a stock amber grid.
   - Images: `chase-sheet-0-30.png` at 18.75–28.13 s; `chase-transitions.png`, rows 2 and 3.

8. [major] **Streaks cross the planet, and the planet is still a code sphere.**
   - 13.13 s: white lines cross the ring.
   - 16.88 s: an amber line cuts over the top of the planet, and white dashes cross its face.
   - `chase-sheet-0-30.png`

9. [major] **The hero is narrower than a sixth of the frame in the warp.** At 13.13 s and 15.00 s it is about an eighth of the frame width.
   - `chase-sheet-0-30.png`

10. [major] **At 390 px the pursuers don't read as ships.** They are three dark-brown slabs in the same colour as the rocks, with amber flecks, so they look like debris.
    - `chase-390-poster.png`, left half

11. [polish] **The engine plume is now a large blue blob instead of a white ball.** It is still as big as the hull at 13.13 s and 18.75 s, and it hides the ship's tail at 17.40–17.80 s.
    - `chase-sheet-0-30.png`; `chase-transitions.png`, row 2

12. [polish] **Space is warm brown, not dark, and in the deutan copy it is olive.** The blue rim on the rocks barely shows.
    - `chase-sheet-0-30.png` and `chase-sheet-0-30-deutan.png`, 0.00–11.25 s

13. [polish] **A rock still touches the hero in the poster.** It sits against the right of the cockpit, at about (265, 95).
    - `chase-390-poster.png`

14. [polish] **I can't confirm that the seam flash is under 0.3 s.** Only 29.80 s is washed out, so the flash lasts between 0.2 and 0.4 s.
    - `chase-transitions.png`, row 3

**Colour for a deutan viewer passes.** In `chase-sheet-0-30-deutan.png`, blue stays apart from amber and cream in every section: the planet's band, the warp sky and the city windows. Light stays apart from dark. There is no teal, and no navy with purple.

## The previous review's findings in this pass

- **Changed but still open:** 11, the plume. It is no longer a white ball, but it is still a large blob (finding 11).
- **Not fixed:** 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13 and 14.

blockers 0, majors 10, polish 4

REVISE

## look pass

# Chase: rendering and detail review

I checked all 16 close-ups. Three groups of crops show the same frame:
- every crop at 15 s;
- every crop at 24 s;
- `pursuer1-6.png` and `hero-6.png`.

No pursuer is in frame at 15 s or 24 s. The brief says they are gone at the warp. In the city their absence is a composition item, so I make no rendering finding for pursuers there.

## Findings

1. **[major] The hero's hull is still not cream.**
   - At 2.5 s the body is lavender-grey and only the wing is peach-cream, so it reads as two materials. The body is at about (480–650, 210–300) and the wing at about (545–645, 270–360).
   - At 6 s the hull is peach, with blue-lavender panels underneath at about (700–800, 460–540).
   - At 24 s the hull is grey-lavender.
   - It reads cream only at 15 s.
   - Images: `hero-2.5.png` 2.5 s, `hero-6.png` 6 s, `hero-24.png` 24 s.

2. **[major] The hero's colours are wrong at 24 s, and the cockpit blue has ragged edges.**
   - The trim is amber or peach: the octagon frame at about (860–955, 195–270), the two gun barrels at about (690–880, 260–345) and the wing edges. The brief wants blue trim #4f8fff and keeps amber for the pursuers.
   - The cockpit blue is a lumpy blob at about (805–880, 175–225).
   - At 2.5 s the line between blue and grey is a sawtooth at about (930–960, 150–200) in `pursuer0-2.5.png`. It is patchy at about (540–600, 205–235) in `hero-2.5.png`.
   - Images: `hero-24.png` 24 s, `pursuer0-2.5.png` 2.5 s.

3. **[major] The ships and rocks look like stock low-poly models, not the 90s anime painted look.**
   - Everything is flat-shaded, with no outlines and no toon bands.
   - There is no blue rim light: no ship or rock edge picks up blue. The dark sides go to flat brown or dull purple.
   - The pursuers' charcoal hulls are the same value as the rocks around them.
   - Images: `hero-2.5.png`, `pursuer2-2.5.png` 2.5 s; `pursuer0-6.png` 6 s.

4. **[major, new] The pursuers' amber trim reads as loose sticks floating off the hull.**
   - Each pursuer has two long amber bars fanning out from its rear, in a V, with nothing dark joining them to the hull. At 2.5 s they are at about (145–230, 258–280) and (305–350, 228–250) in `pursuer0-2.5.png`. At 6 s they are at about (115–225, 65–120) and (60–225, 148–192) in `pursuer0-6.png`.
   - They look like wing edges whose wing faces don't render: either back-face culling or charcoal lost against the sky. Check `side` on that material.
   - The amber engine glows show as crescents cut off by the hull, which read as holes: at about (250–290, 128–140) and (515–555, 238–255) in `pursuer0-2.5.png`.
   - This is a large part of why the pursuers read as debris.

5. **[major] The planet ring is see-through, and the planet is still a code sphere.**
   - Where the ring crosses in front of the planet, the planet's bands show through it, at about (0–200, 50–130) in `hero-15.png`.
   - The inside edge of the ring shows as a pale ellipse over the lower planet, at about (345–440, 262–288) in `pursuer0-15.png`.
   - The sphere is smooth with soft bands, no terminator and no painted detail. The planet-* models in the library are still unused.
   - Images: `hero-15.png`, `pursuer0-15.png` 15 s.

6. **[major] Warp streaks are still drawn over the planet's face.**
   - White sparks sit on the disc at about (350–480, 250–340).
   - An orange streak starts on the face at about (450, 248) and runs off to the upper right.
   - A thin orange line crosses the top of the planet at about (400–415, 140–250).
   - Image: `pursuer0-15.png` 15 s.

7. **[major] The city is still plain boxes with confetti windows.**
   - The windows are scattered amber, blue and white dashes, with no floor rows. Nearly all are lit.
   - The tower faces are untextured.
   - The street is the stock amber grid on black.
   - Image: `hero-24.png` 24 s, the whole frame.

8. **[polish] The tower corners have seams and the bases are unfinished.**
   - At the corner, the windows bunch into a bright vertical seam at about (300–370, 0–440). The dense far faces at about (900–960, 0–160) will shimmer in motion.
   - The tower face ends at about y 380–440 with no base and no contact with the street.
   - Image: `hero-24.png` 24 s.

9. **[polish] At warp the hero's plume is a pale blue disc and cone that sits off the ship.** The disc is at about (620–660, 200–225) and the cone at about (675–940, 190–230), with a gap from the hull, so it reads as a separate shape.
   - Image: `hero-15.png` 15 s.

## The previous look-pass findings

- **Fixed:**
  - 9: the orange streak no longer runs across the hero's hull. It now stops at the nose, at about (420, 232) in `hero-15.png`.
- **Changed but still open:**
  - 8, the engine glows: they are no longer white polygon discs. The pursuers' glows are now amber crescents cut off by the hull (finding 4). The hero's warp plume is now a detached pale disc and cone (finding 9).
- **Not fixed:**
  - 1, the hull colour: finding 1.
  - 2, the trim and the cockpit edge: finding 2.
  - 3, the stock flat look with no rim: finding 3.
  - 4, the see-through ring: finding 5.
  - 5, streaks over the planet: finding 6.
  - 6, the confetti city: finding 7.
  - 7 and 10, the shimmer and the corner seams: finding 8.

The builder's notes dispute nothing in this pass.

blockers 0, majors 7, polish 2

REVISE

## gate pass

# Chase gate: 6 frames at 1920×1080

None of the six frames is good enough for temet.ai. Each "no" counts as a blocker. The 1.57 s frame was rendered from space; the other five are all the same city of code boxes.

## Frame by frame

1. **[blocker] 1.57 s: no.** `frame-1.57.png`
   - The hero looks like a stock low-poly model. It has flat facets, no outline, no toon bands and no blue rim light. The hull is lavender-white with blue-grey edge faces at about (955–1000, 430–590), not cream #f4ead2.
   - The three pursuers are flat brown slabs, the same brown as the rocks around them. They read as debris with amber bars stuck on, at about (190–720, 270–700).
   - The tracer bolts float as loose amber dashes between and beside the pursuers, at about (415–640, 360–565). They don't come from any gun and don't point at the hero.
   - The hero has no engine light or plume at all.
   - Space is warm brown, not dark. The rocks have no blue rim.
   - This is not the shot the brief asks for here: a low front three-quarter with the camera ahead of the hero looking back. The camera is level with the hero, off to its side.

2. **[blocker] 17.45 s: no.** `frame-17.45.png`
   - The hero is a big lump of grey-white blocks. The frame cuts it off at the bottom edge, at about (860–1180, 560–1080).
   - Its blue parts are flat, unlit shapes with ragged edges: one at the bottom at about (860–1060, 975–1080) and one at about (920–1100, 510–545) at the far end.
   - There is no engine glow, so you can't tell which end is the front. The blue-tipped boom points at the camera, so the ship reads as flying tail-first.
   - The brief puts the planet shrinking and the city rising out of haze at 16.5–18 s. Here the city is already complete and sharp, with no haze and no planet.
   - A flat blue slab sits at the vanishing point at about (920–965, 330–470) and reads as a hole in the set.
   - The towers are untextured boxes covered in random amber, blue and white window dashes. The windows have no floors, and nearly all of them are lit.

3. **[blocker] 19.36 s: no.** `frame-19.36.png`
   - The hull is peach-tan, not cream.
   - The cockpit is a flat blue polygon with a jagged outline at about (920–1120, 665–840), with a grey patch beside it. The ship reads as a crumpled lump, not as a ship.
   - At about 300 px wide the hero is under a sixth of the frame.
   - The city has confetti windows and plain boxes. The street is the stock amber grid.

4. **[blocker] 20.3 s: no.** `frame-20.3.png`
   - It has the same peach hull and the same jagged flat-blue cockpit as 19.36 s, at about (900–1080, 680–870).
   - At about 260 px wide the hero is roughly an eighth of the frame.
   - The overhead bridge is a flat black slab with a blue stripe, at about (565–1225, 60–155).
   - The window faces are confetti. The ones close to the camera are big blurry rectangles that look like placeholders.

5. **[blocker] 21.77 s: no. The hero is lost.** `frame-21.77.png`
   - The hero is about 70 px of grey-blue at (925–995, 505–565), about 4% of the frame width. It blends into the window speckle around it.
   - The brief's 21–24 s shot is a low pass at street level with the hero flying over the camera. Here the hero is far down the canyon.
   - The far tower faces turn into noisy speckle that will shimmer in motion, at about (1040–1250, 180–650).

6. **[blocker] 29.1 s: no.** `frame-29.1.png`
   - The hero is nowhere in the frame.
   - Every surface is the same window texture, roofs included. The roofs show lit "windows" at about (1340–1920, 620–800) and (500–760, 860–960), so the city reads as one tiled pattern and the towers don't read as buildings.
   - The dense speckle shades into moiré on every receding face.
   - The sun disc is the only painted element in the frame.

## Findings that run across frames

7. **[major] The hero's recolour is wrong in every frame.** The brief asks for a cream hull with blue trim.
   - The hull is lavender-white in space and peach-tan in the city.
   - The blue sits in ragged patches where faces are split.
   - `frame-1.57.png`, `frame-19.36.png`, `frame-20.3.png`

8. **[major] The hero shows no engine light in any frame.** With no engine glow, you can't tell which end of the hull is the front, and in the city the blue-tipped end facing the camera reads as the nose.
   - `frame-17.45.png`, `frame-19.36.png`, `frame-20.3.png`

## The previous review's findings in my area

- **Not fixed:**
  - hull not cream (look 1, composition 2);
  - stock flat shading with no rim light (look 3);
  - confetti windows on boxes (composition 7, look 6);
  - hero cut off by the frame edge (composition 3: 17.45 s);
  - pursuers read as debris (composition 10);
  - space is brown (composition 12);
  - hero under a sixth of the frame (composition 9, now in the city: 19.36 and 20.3 s);
  - no haze change from warp to city (composition 5: 17.45 s).
- **Plume ball (composition 11, look 8):** the white ball is gone, but the engine now shows no light at all (finding 8).

blockers 6, majors 2, polish 0

REVISE

## motion pass

# Chase: motion, physics and timing review

The chase does not pass this round: 1 blocker and 9 majors. The worst problem is that the camera passes inside a rock during the 3.2 s near miss. Of the previous round's findings in my area, the missing probes, the shot counts and the stray flashes are fixed. The other seven are still open.

I read the three strips (5.50–6.38 s, 14.50–15.38 s and 23.50–24.38 s), the brief, the lessons, the previous review and the notes.

## Findings

1. **[blocker] The camera passes inside rock74 for 8 frames, from 3.30 to 3.47 s.**
   - That is the 3.2 s near miss. The brief says near misses pass beside the hero, "never across the lens".
   - The notes say there is no TOUCH line, but this round's physics run finds this and four touches.
   - Evidence: anim physics, CAMERA INSIDE. No strip covers 3.3 s.

2. **[major] All four ships fail the nose check: 90° off the direction of flight in 100% of moving frames.** This is the same failure Dawid found in `lessons/ships-fly-sideways.md`.
   - The probe declares the hero's nose as -x and the pursuers' as +x. The brief and the lesson say the nose is turned to -z by `orient()`.
   - The images disagree with each other:
     - At 5.50–5.88 s the hero looks aligned. The prongs lead to the right, the blue plume trails on the left, and the rocks drift left.
     - At 14.50–15.00 s the blue plume streams out to the right, ahead of the hero as it moves right and towards the camera (finding 9).
   - Either the probe declares the wrong axis or the model is turned wrong. That needs settling with `anim models --top` and `orient.json`, not leaving as is.
   - Evidence: anim physics; `chase-strip-5.5.png` 5.50–5.88 s; `chase-strip-14.5.png` 14.50–15.00 s.

3. **[major] Banking has nothing to do with the turns.** The ships bank against the turn in 26–41% of turning frames: hero 253/610, pursuer1 208/632, pursuer0 184/631, pursuer2 165/634.
   - The notes say flipping the sign gives about 40% either way. That points to a roll that is out of phase with the turn: it follows position, not sideways acceleration.
   - No ship visibly rolls in any strip:
     - the hero is rigid from 5.50 to 5.88 s and from 24.00 to 24.38 s;
     - the pursuers hold their attitude from 6.00 to 6.25 s.
   - Evidence: anim physics; `chase-strip-5.5.png`; `chase-strip-23.5.png` 24.00–24.38 s.

4. **[major] Pursuer1 passes through two rocks.**
   - rock74: overlap up to 5.8 m for 0.4 s, at 3.93–4.03 s.
   - rock206: overlap up to 1.3 m, at 7.70–7.80 s.
   - Evidence: anim physics.

5. **[major] The camera jerks inside shots: 11 frames, at 10.90, 10.93, 12.40, 12.43 and 17.00 s.**
   - 12.40 and 17.00 s sit near the speed-ramp edges the notes moved (12.2 and about 17), so the ramp's ease probably leaks into the camera.
   - The cause is not yet found.
   - Evidence: anim physics.

6. **[major] Speed still does not read in the asteroid field.**
   - In the side shot the hero is parked at about (370, 130) from 5.50 to 5.88 s. The brief asks for it to cross the frame left to right.
   - Rocks drift about 15 px per 0.125 s, which looks slow for 40 m/s.
   - In the look-back from 6.00 to 6.38 s, the big rock at the top and the pursuers barely move.
   - Evidence: `chase-strip-5.5.png`, 5.50–6.38 s.

7. **[major] The pursuers fire away from the hero.**
   - From 6.00 to 6.38 s their amber bolts run down and to the left.
   - The hero is in the bottom-right foreground.
   - This is Dawid's "they shoot somewhere".
   - Evidence: `chase-strip-5.5.png`, 6.00–6.38 s.

8. **[major] The warp flyby is unchanged.**
   - The streaks burst out from the planet's centre, although this is a side pass.
   - They are redrawn every frame, so no streak can be followed from one frame to the next, and they read as flicker.
   - The hero never crosses the planet's face. It stays to the right and leaves the frame at 15.38 s.
   - Evidence: `chase-strip-14.5.png`, 14.50–15.38 s.

9. **[major] The hero's blue plume points the way it is flying.**
   - From 14.50 to 15.00 s a blue cone or beam runs from the hero to the right edge, about (1210, 145) to (1445, 155) at 14.75 s.
   - The hero itself moves right, from about x 305 to 425.
   - Evidence: `chase-strip-14.5.png`, 14.50–15.00 s.

10. **[major] There is no flyover in the street-level pass.**
    - From 23.50 to 23.88 s the hero stays a speck at about (240, 135) at the far end of the canyon.
    - The camera does not move: the street lines and windows sit at the same pixels.
    - The shot cuts at 24.00 s without the hero ever reaching the camera.
    - Evidence: `chase-strip-23.5.png`, 23.50–23.88 s.

11. **[polish] Two pursuers graze rocks.**
    - pursuer2 and rock0: 0.1 m, at 3.83–3.87 s.
    - pursuer0 and rock2: 0.5 m, at 10.07–10.13 s.
    - Evidence: anim physics.

12. **[polish] The camera does not shake at warp speed.** The planet holds the same pixels for 0.9 s.
    - Evidence: `chase-strip-14.5.png`.

13. **[polish] The ground grid jumps from frame to frame in the tracking shot.**
    - The line near the bottom-left is at about x 215 at 24.00 s and about x 85 at 24.13 s.
    - Evidence: `chase-strip-23.5.png`, 24.00–24.38 s.

14. **[polish] Section 3 ends with a shot only 0.2 s long.** That fragment comes after the wrap. The brief asks for a change every 2 to 4 s.
    - Evidence: anim timing.

## The builder's dispute

The notes say the hero's teleport at 29.77 s is the loop wrap, hidden under the 29.6–29.9 s flash. I accept that. The brief moves from the city back to the asteroid field at that point and allows a 0.3 s pulse there. I dropped the finding, but no image this round shows 29.6–29.9 s, so the cover is not confirmed.

## The previous review's findings in my area

- **Fixed:**
  - 1, the missing probes.
  - 2, the shot counts. Timing now finds 4, 3 and 6 shots.
  - 6, the stray flashes. 0.00 s of the loop is now blank.
- **Changed but still open:** 7, the jumping engine glow. It is now a steady beam, but it points the wrong way (finding 9).
- **Not fixed:**
  - 3, speed in the asteroids (finding 6);
  - 4, the warp flyby (finding 8);
  - 5, the flyover (finding 10);
  - 8, no shake at warp (finding 12);
  - 9, banking (finding 3);
  - 10, the grid jumping (finding 13).

blockers 1, majors 9, polish 4

REVISE

## Verdict

composition: REVISE, look: REVISE, gate: REVISE, motion: REVISE

REVISE
