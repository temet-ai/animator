# animator

Tools, lessons and scenes for making real-time three.js animations and checking them frame by
frame. Built from the work on temet.ai's round-stage cover (November 2026).

```
npm install
npm run anim -- sheet stage-cover        # the stage cover's whole loop in one image
npm run anim -- gpucheck stage-cover     # the same frames on software and the real GPU
npm run anim -- help
```

- `scenes/`: one folder per animation, each keeping `lib/contract.ts`.
- `tools/anim.mjs`: stills, frame-exact recordings, contact sheets, GPU comparison, frame times,
  probes, page screenshots, colour-blind checks.
- `tools/assets/`: model shrinking (glTF Transform, meshopt).
- `lessons/`: what went wrong and the check that catches it now.
- `docs/`: research on outside tools and techniques, and asset sources.
- `.claude/`: the `animate` skill (the work loop) and the `animation-reviewer` agent.
