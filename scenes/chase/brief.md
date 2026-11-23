# Chase: brief

A small cream ship is chased through an asteroid field, warps to a planet, then flies low through
a city. 30 s loop, no music, no text. Site direction: 90s anime retro-future, bold, painted depth.
No teal, no navy with purple, no Japanese text. Dawid is red-green colour blind, so the colours
that must stay apart are blue against amber/cream, and light against dark. Red and green never
carry a meaning (lessons/one-light-colour.md, docs/craft.md "Colour and look").

No reference image or clip has been given. The look is unapproved; until it is, the poster frame
(POSTER_T) is the hero still and must PASS first (docs/craft.md "Process").

## Figures (all from library/ultimate-space-kit, CC0, recoloured to the palette)

- hero: spaceship-VSxUAFhzbA (long, narrow). Cream hull #f4ead2, blue trim #4f8fff, blue cockpit
  #7fb4ff, blue-white engine light. Nose to -z, banks into the weave. At least a sixth of the
  frame width in every shot where it is the subject.
- pursuers (3): spaceship-Jqfed124pQ (wide, flat: a different silhouette). Charcoal hull #2a2420,
  amber trim and amber cockpit #ffb347, no blue anywhere. About 1.5 x the hero's size, 14 to 26 m
  behind it, closing from 26 m to 14 m over the asteroid section; gone at the warp.
- asteroids: rock-* and rock-large-* models (7 files), about 260 instanced, tumbling, warm grey,
  brown and ochre with a blue rim light. None inside 7 m of the path. Near misses at 3.2, 6.8 and
  9.5 s pass beside the hero, never across the lens.
- code-built, because no model is: light, engine plume, warp streaks, tracer bolts, sky, stars,
  sun disc, ground grid, city towers and bridges (open: see below).
- planet: planet-* models are copied but not yet used (open).

## Sections

1. Asteroids, 0 to 12 s, 40 m/s, weaving (period about 8 s, second harmonic 3 s).
   Light: amber key, blue rim, dark sky with stars (space is dark; no flat orange).
   Shots:
   - 0 to 3 s: low front three-quarter, camera ahead of the hero looking back, hero large,
     pursuers small behind it; rocks stream past the lens edges. Poster moment is here at 2 to 3 s.
   - 3 to 6 s: side tracking, hero crossing frame left to right, near miss at 3.2 s passes behind it.
   - 6 to 9 s: look back over the hero's tail at the pursuers closing, near miss at 6.8 s.
   - 9 to 12 s: wide shot from above showing the field, hero and pursuers as small figures, near miss
     at 9.5 s seen from outside; then the camera drops behind the hero as the warp starts.
   Transition out: speed rises 40 to 220 and the rocks stretch into streaks (shown, not hidden);
   one 0.3 s white pulse at 12.8 s at most.
2. Warp, 12 to 18 s, speed 220 then back to 50. Light: white key, amber rim, blue-white sky.
   Shots:
   - 12 to 14.5 s: behind the hero, FOV widening, streaks stretching out of the rocks.
   - 14.5 to 16.5 s: side flyby, hero crossing the planet's face; streaks pass in front of or behind
     the planet, never over it; the ring is opaque where it crosses in front.
   - 16.5 to 18 s: low behind, speed falls, the planet shrinks and the city rises out of haze.
   Transition out: haze thickens to amber and the towers resolve out of it; no flash over 0.3 s.
3. City, 18 to 30 s, 50 m/s, 3.5 to 5 m above the street. Light: amber key, blue rim, amber to cream
   sky, a low banded sun. Windows in rows on floors, a few lit, not confetti.
   Shots (one change every 2 to 4 s):
   - 18 to 21 s: chase cam behind the hero, canyon ahead;
   - 21 to 24 s: low pass at street level, hero flies over the camera;
   - 24 to 26 s: side tracking along a tower face, bridge passes over;
   - 26 to 28 s: look back at the pursuers re-entering, hero banking through a turn;
   - 28 to 30 s: wide shot of the city and the sun, camera easing back to the opening framing.
   Transition into the loop: the camera swing and a short (0.3 s) light pulse at 29.6 s, so 0 s
   and 30 s are the same framing.

## Camera, tempo, budget

- Ease in and out, bank into turns, shake only at speed. Cuts as well as moves.
- Under 5% of the loop white or black (docs/craft.md "Time").
- Scene JS about 160 KB gzipped; assets are the 4 ship and 7 rock models, about 400 KB, loaded with
  `load`. 60 fps on the desktop GPU, inside budget at 4x CPU throttle (not yet measured).
- `SECTIONS` on the default export is [12, 18] so the review shows both changes.

## Open

- shots are written but the camera code is still one move per section (the review's finding 6);
- flashes still run 0.7 to 1.4 s, over the 0.3 s rule (finding 1);
- city towers and street are still code shapes; planet is a code sphere;
- orientation, size and recolour of the models were chosen from INDEX.md sizes, not seen;
- pursuers are absent in the city; no sound; no scene.json.
