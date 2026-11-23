# Chase: brief

A small ship is chased through an asteroid field, warps to a planet, then flies low through a
city. 30 s loop, no music, no text. Site direction: 90s anime retro-future, bold, painted depth.
No teal, no navy with purple, no Japanese text. Dawid is red-green colour blind, so the colours
that must stay apart are blue against amber/cream, and light against dark. Red and green never
carry a meaning.

No reference image or clip has been given yet. This brief is written from Dawid's one-line
description; the look is unapproved (docs/research-best-in-breed.md asks for one approved hero
still before building a system).

1. Figures:
   - hero ship: cream hull, blue cockpit and blue-white engine, nose to -z, banks into its weave;
   - three pursuers: charcoal hulls with amber lights, bigger than the hero, 14 to 26 m behind,
     flying the hero's own path a fraction of a second late (0 to 13 s), left behind by the warp;
   - asteroids: about 260 tumbling rocks in warm grey, brown and ochre, none inside 7 m of the
     path, three near misses at 3.2 s, 6.8 s and 9.5 s;
   - warp: streaks and a light core, planet with bands and a ring (12 to 18 s);
   - city: dark towers with lit windows, bridges over the lane, a low sun with banded disc.
2. Sections (one table in entry.ts, `SECTIONS`):
   - asteroids 0 to 12 s, 40 m/s, weaving;
   - warp 12 to 18 s, speed 40 to 220 and back to 50, flash at each end;
   - city 18 to 30 s, 50 m/s, 3.5 to 5 m above the street.
   Flashes at 12.2 to 13.6, 17.5 to 18.6 and 29.1 to 0.9 hide the cuts, so the loop is seamless.
3. Lights per section: asteroids amber key with blue rim; warp white key with amber rim and a
   blue-white sky; city amber key, blue rim, amber to cream sky, cream, amber and blue windows.
4. Camera: 0 to 12 s ahead of the hero looking back at it with the pursuers behind; swings
   round 12.6 to 14.8 s to behind the hero, looking forward, for warp and city; swings back
   under the flash at 28.8 to 29.6 s. FOV widens in the warp.
5. Tempo: fast. Speeds above; the weave period is about 8 s, with a 3 s second harmonic.
6. Budget: scene JS about 160 KB gzipped (three and postprocessing), no assets downloaded,
   60 fps on the desktop GPU, and inside budget at 4x CPU throttle (not yet measured).

Open:
- everything is built from code shapes; no artist-made ship or rocks (lessons/made-figures-not-code-shapes.md);
- pursuers are absent in the city;
- no sound, no poster still, no scene.json live copy.
