# Every group doing one move forever

**Seen.** "each character seems to have only a set movement. like clapping or jumping?" The
reference video gives each group its own move and changes them with the song's sections.

**Cause.** Each group was given a single clip.

**Fix.**
- Each group has a move per section (`moves: [walk, walk, clap, walk]`), with sections of 8 bars.
- Blend over half a beat at a change.
- Turn over one beat: walking faces along the path, standing faces out or in.

**Check.** `anim sheet <scene>` over the whole loop. One image shows whether anything changes
between sections. One frame per section is the least to look at; a recording of 12 s says
little about a 63 s loop.
