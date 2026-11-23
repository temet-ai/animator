# What Dawid found (23 November 2026)

Every item here is a **blocker** until the frames show it fixed. Reviewers check each one by
number; lanes fix these before anything in the review.

1. **Ships fly sideways.** "they are not even facing the right directions, they all point in weird
   directions". Fixed in the motion lane (noses from orient.json); confirm in every frame.
2. **Engines in the wrong place.** Still open after the first merge (23 Nov, 14:00): "the thruster
   hole still exists in the ship". The nozzles show as holes in the hull; fill each with a lit
   nozzle and the thrust must come out of it. "giant holes... where i assume thrusters are supposed to be on
   the wings... but then the thrust comes from the back?" Thrust must come out of the model's own
   nozzles (find them in the model; the wing pods' openings are engines), pointing backwards,
   with a glow inside each nozzle.
3. **Shots don't go from ship to target.** "the weapon shots are going from right to left, not
   anywhere from the ship to the target". Every shot leaves a gun on the shooter along its nose
   (or leading its target) and stops at what it hits, with an impact. Use lib/weapons.ts.
4. **No texturing; brown and cream shapes.** Surfaces need detail: panel lines, wear, decals,
   lit windows on the hull. Flat-coloured low-poly reads as placeholder.
5. **No physics or ray casting.** Hits, near misses and collisions are worked out, not faked:
   lib/weapons.ts sweeps each shot against moving colliders; ships never pass through rocks.
6. **Asteroids in the city.** "when it gets to the city asteroids in it?" Nothing from the
   asteroid section exists in the city.
7. **The planet appears, then appears again.** Going from the asteroids to the planet, it pops in
   twice. It must come into view once and stay.
8. **The warp doesn't get closer.** "they warp to it, but it stays the same size". During the warp
   the planet must grow until it fills the frame and the ship drops into its sky.
9. **Ships flying straight up in the city.** A ship pointing vertically between towers; flight in
   the city is level, banking through turns.
10. **Scenes drop in weirdly.** Things pop in mid-shot; sections cut in without a transition.

After the first merged render (14:00) Dawid said "thats a lot better", and added:

11. **The explosions are weak.** "the explosions are kind of meh". A hit needs a real burst: a hot
    core, an expanding shock ring, debris flying out and tumbling, smoke that lingers, and light
    from the blast on nearby hulls and rocks.
12. **The ships sway instead of dodging.** "the ships just seem to be swaying and not actually
    properly dodging". Evasion has a cause and a shape: a hard break, roll or jink at the moment a
    shot or rock threatens, with anticipation, the move itself and a settle. Not a constant
    sine-wave wobble.
