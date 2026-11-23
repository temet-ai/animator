# A black frame on NVIDIA only

**Seen.** "The site just shows a stage then goes black." The still poster showed, then the canvas
took over and stayed black on Dawid's desktop (RTX 2080 SUPER, Chrome, ANGLE on Vulkan). Every
SwiftShader still and recording looked fine.

**Cause.** The pmndrs `EffectComposer` was set to multisample (`multisampling: 4`) with a HalfFloat
frame buffer, and bloom ran on it. On that driver path the result came out black. SwiftShader
does not show this.

**Fix.** `new EffectComposer(renderer, { frameBufferType: HalfFloatType, multisampling: 0 })`, and
smooth edges with `SMAAEffect` on desktop instead.

**Check.** `anim gpucheck <scene>` renders the same times on SwiftShader and on the real GPU, and
fails when the GPU frame is much darker or differs in more than a quarter of its pixels. It
prints the GPU's renderer string. If that string says SwiftShader, the GPU run fell back to
software and proved nothing. Run it after any change to the renderer, the composer or the
effects, and before showing anything.
