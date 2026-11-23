# Stairs that walkers leave a step early, climbed in jerks

**Seen.** "they seem to be jerking and get to the second last step and then just exit the stairs
rather than going all the way down."

**Cause.**
- The treads were sized from an older stride, so the flight reached past the walkers' path, and
  the path turned off the stairs before the last tread.
- The body's height came from the tread under it, so it jumped a whole riser at a time.

**Fix.**
- Use fixed treads that end inside the path.
- The body rides a smooth slope along the flight (`rampAt`), set half a riser low.
- Only the feet step: two-bone IK lifts each foot onto the tread under it.

**Check.** Record each flight close up with `anim rec --view` from bottom to top and back, and
watch every step. `anim probe <scene> feet` along the flight shows a foot height that should
match a tread height while planted.
