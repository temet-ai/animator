# Figures made by an artist, not built from code shapes

**Seen.** "they are still just these ugly box shapes", then "not like stick figures". Several rounds
of better lathe-turned limbs and instanced body parts did not get past this.

**Cause.** People built from primitives in code read as mannequins at any detail level. The time
went into polishing the wrong thing.

**Fix.** Rigged CC0 characters made by an artist: Quaternius's Animated Men and Animated Women packs,
from Poly Pizza. Recolour them per group, merge each one's parts into one SkinnedMesh with the
costume colours painted in as vertex colours, and shrink them with `tools/assets/strip.mjs`. That
is about 200 KB each with three clips.

**Check.** Before building any figure or prop in code, look for a CC0 model (see
`docs/sources.md`). Look at a close-up still (`anim shoot --view`) at the size a reader zooms
to on a phone, not only the full frame.
