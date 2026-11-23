# Stage cover: brief

The animated cover of temet.ai's post on ask-kit's kits (22 November 2026). It is inspired by the
round tiered stage with stairs in Daft Punk's "Around the World" video (Michel Gondry, 1997), and
by a second reference Dawid sent: stepped boxes, a wall of glowing coloured discs, and groups that
each do their own move and change it with the song's sections.

No band names, logos, helmets or music. Site direction: 90s anime retro-future, painted depth,
bold, in motion. No Japanese text, no teal, no navy with purple. Dawid is red-green colour blind.

1. A round stage on a floor of rings, with a tier and a drum on top. Two flights of stairs
   run from the floor to the tier.
2. Tempo 121.3 BPM. The loop is 128 beats (32 bars, 63.3 s) in four 8-bar sections: groove,
   build, full, drop.
3. Groups and their move per section:
   - outer ring, in suits: walk, walk, stop facing in and clap, walk;
   - stairs: walk up one flight, across the tier and down the other, all four sections;
   - tier, red jackets: clap, walk round, jump, clap;
   - top drum, amber dresses: jump, clap, jump, walk.
4. Feet stay planted while on the ground. Stair walkers take every tread down to the floor.
5. Light colours per section: amber; blue; blue, amber, red and white together; red. Columns
   of round lights stand behind the stage, the floor rings pulse on the beat, and bulbs ring
   the tiers.
6. It plays only while on screen and the tab is visible, and has a Pause/Play button. The still
   poster shows before it loads, with reduced motion, and without WebGL 2.
7. Budget: the scene's JS loads lazily (three plus postprocessing, about 160 KB gzipped). The
   models are about 800 KB. It should hold 60 fps on the desktop GPU at 4x CPU throttle.

Open when last shown (23 November):
- suits and stair walkers can overlap at the foot of the stairs;
- tier figures behind the drum show only as heads;
- hands look blocky up close;
- there is no sound.

Found by `anim motion` (23 November, first run):
- Stair walkers plant on only a few tread heights: the left foot on 0.20, 1.00 and 1.20, and the
  right foot only on 1.20 (the tier). On the stairs the feet move while they should be planted,
  so the climb is not yet foot-by-foot on every tread.
- The outer ring's right foot is planted once in the whole loop, and the left 48 times. Check
  whether the clap clip steps, or the right foot slides.
- The tier group's left foot slides 3.3 cm at 47.5 s, the blend into the jump section.
