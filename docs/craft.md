# Craft: what makes a scene good

The rules a scene is built to and reviewed against. Each comes from a finding the reviewer or
Dawid made, and names its source. Add to it when a review finds something new; a rule that a
check can test belongs in `tools/anim.mjs` too.

## Actors

- **Use made models.** Ships, vehicles, rocks, buildings, creatures and people come from
  `library/` (`lessons/made-figures-not-code-shapes.md`). Build from code only what no model is:
  light, streaks, particles, rings, sky, ground grids.
- **Recolour every model to the scene's palette.** Library models come with their own colours
  (magenta hulls, teal canopies). Run `node tools/assets/inspect.mjs <glb>` to
  see how a model is coloured. Quaternius models paint every part from one swatch texture
  (the inspector lists each swatch with its share of the surface), so use
  `recolorAtlas(root, { "#476527": "#f2e6cc" })` from `lib/recolor.ts`. Kenney models use named
  materials (window, roof, border), so use `recolorMaterials`. Never guess at a texture. Before
  choosing a model, look at it with `anim models <glb...> -q "..."`.
- **The hero reads at 390 px wide.** Make it at least a sixth of the frame width in most shots,
  with a silhouette and a colour nobody else has. (Chase review: a 45 px hero and 25 px
  pursuers merged into one smudge.)
- **Opponents look like opponents.** Give them a different silhouette, a different main colour
  and a size of their own. Keep them where the story puts them: pursuers behind, and closing in
  over the section. (Chase review: pursuers sat level with the hero and shared its blue.)
- **Nothing covers the hero for more than a few frames.** A near miss passes the hero, never the
  lens. (Chase review: a rock filled 60% of the frame at the planned near miss.)

## Camera

- **Change the shot every 2 to 4 seconds.** Mix chase cam, side tracking, a low pass, a flyby
  past the camera, a look back at the pursuers, and a wide shot that shows where we are. Cut as
  well as move. A section with one composition is a still with noise. (Chase review: six city
  frames, one composition.)
- **Move with intent.** Ease in and out, bank into turns, lead the action, and shake only on
  impact or speed. Each move follows something.
- **Show depth.** Use parallax layers (near, middle, far), atmospheric fade with distance, rim
  light on the hero against the background, and scale cues. Painted depth is the site's look.

## Time

- **Show transitions; don't hide them.** A flash or fade lasts 0.3 s or less. The change itself,
  such as streaks stretching into a warp or a city rising out of the haze, is the best part.
  Under 5% of the loop should be white or black. (Chase review: 15% of the loop was flash.)
- **The poster frame is a hero moment:** hero, opponent and place all in shot, never a flash
  (`POSTER_T`).
- **The loop point should be invisible.** Seen on the sheet, the frames at 0 s and at the end
  should belong to the same moment.
- **Give speed several cues at once:** streaks, parallax, motion of the near layer, engine glow,
  and the camera lagging the hero.

## Motion and physics

- **Craft fly nose first.** Load every model with `lib/models.ts` from its pack's `orient.json`.
  Engines sit at the tail and point backwards; shots leave the guns along the nose. Never infer
  a nose from a bounding box.

Checked by `anim physics`; the review fails on what it flags.

- **Craft have mass.** Accelerate and turn over at least 0.3 s. Keep acceleration under about
  15 g, and never jump from place to place (a teleport) inside a shot.
- **Bank into turns.** Roll towards the inside of the turn, in proportion to how hard it turns,
  with roll leading the turn slightly. A craft flying straight still drifts and wobbles a little.
- **Things don't pass through each other.** Near misses keep a gap. A hit needs a reaction:
  a flash, debris, a shake.
- **The camera has mass too.** It is never inside anything. It moves smoothly within a shot (no
  jerk), and cuts between shots are clean.
- **Secondary motion makes it feel alive:** engine flicker, debris tumbling at its own rates,
  parallax in the background, light sweeping over hulls as they turn.

## Rendering and detail

Judged from `anim closeups`.

- Every model has its stock colours replaced, and nothing still looks like a placeholder.
- One key light direction per section, a rim light separating the hero from the background,
  and soft fill. Emissive parts glow; bloom only on what emits.
- The toon ramp and outlines give the 90s anime look. Outline width stays steady with distance.
- Transparent things (rings, glows, flashes) sort correctly: nothing shows through a solid.
- No shimmering edges, z-fighting or stretched textures.

## Colour and look

- **Each section has its own palette,** and the hero's colour stays the same through all of them.
- **Space is dark,** with colour in nebulae, rims and lights, not in a flat sky.
  (Chase review: an orange sky read as desert.)
- **Red-green colour blind:** blue against amber or cream holds, red against green or amber
  does not. No teal, no navy with purple (`lessons/one-light-colour.md`). Check with `anim cvd`.
- **Light doesn't pass through solids.** Stars, streaks and glows sit behind or in front, never
  drawn over a planet's face. Rings are opaque where they pass in front.
- **Avoid stock looks.** A plain "Tron" grid, windows that are random confetti, or boxes as
  towers all read as placeholder. Windows come in rows and on floors, with a few lit.
- **Rendering:** `multisampling: 0` plus SMAA, HalfFloat buffers
  (`lessons/black-frame-on-nvidia.md`), and a toon ramp with outlines for the 90s anime look.

## Process

- Write the brief first, with shots per section.
- Get one hero still approved before building out (`docs/roadmap.md` item 5). When building
  through the kit with no approval possible, make the hero still the poster frame and get it to
  PASS first.
- Review every round with `anim review`. Fix causes, not frames.
