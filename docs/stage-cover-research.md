# Cover animation: tiered round stage, cel look, light on phones

Researched 2026-11-23. Local facts were checked in `site/preview/node_modules` (three 0.186.1, postprocessing 6.39.5, next 16.4.6). Claims I could not trace to a source are marked *(unsourced)*.

## Verdicts

| Candidate | Verdict | Reason |
|---|---|---|
| Procedural primitive rig, one InstancedMesh per body part | **use** | Fixes foot sliding and stairs by construction, 40 figures in about 8 draw calls, no download, no licence question |
| KayKit characters + KayKit Character Animations (glTF, CC0) | fallback | CC0 and mobile-ready, but needs 40 SkinnedMesh draws or a baked-animation path, and its walk clips are on flat ground |
| Quaternius packs (CC0 or QAL) | fallback | Same trade-off; check each pack's licence .txt |
| three.js examples Soldier.glb / Xbot.glb | avoid | Mixamo rigs: 2.16 MB and 2.93 MB, Adobe terms rather than an open licence |
| RobotExpressive.glb (Quaternius, CC0) | avoid | 464 KB, but it is a robot, which points straight at the band |
| `MeshToonMaterial` + gradientMap, inverted hull, threshold `BloomEffect`, fog, `LUT3DEffect` | use (installed) | All already in three or postprocessing |
| React Three Fiber | avoid | Not needed, and you don't want it |

Counts: use 3, fallback 2, avoid 3.

## 1. The video's staging

- **Tempo:** the song is 121.3 BPM in E minor. One beat is about 0.495 s and a 4/4 bar about 1.98 s. Source: [Wikipedia](https://en.wikipedia.org/wiki/Around_the_World_(Daft_Punk_song)), Composition section.
- **The groups:** Wikipedia gives five groups of four figures, 20 in all. *(The video has more dancers on screen; Wikipedia's count of four per group is the only count I found, so it is single-source.)*
  - **Robots:** walk in a circle around the outer ring. They stand for the vocoder vocal.
  - **Tall athletes:** tracksuits and small prosthetic heads. They walk up and down one staircase, following the bass line as it climbs and falls.
  - **Disco girls:** dressed like synchronised swimmers. They go up and down a second staircase and stand for the high keyboard.
  - **Skeletons:** dance in the middle of the platform and stand for the guitar.
  - **Mummies:** dance in time with the drum pattern and stand for the drum machine.

  Other analyses mix up which group plays which instrument ([visualmusicarchive](https://visualmusicarchive.org/works/w/daft-punk-around-the-world.html), [Slideshare analysis](https://pt.slideshare.net/syedaruksarali/music-video-analysis-daft-punk-around-the-world)). Treat Wikipedia's mapping as the reference.
- **Stage:** a round, tiered platform meant to look like a vinyl record, with two stairways ([Wikipedia](https://en.wikipedia.org/wiki/Around_the_World_(Daft_Punk_song)); [Mixmag on the storyboards](https://mixmag.net/read/daft-punk-share-storyboards-original-around-the-world-music-video-news)). Gondry's brother Olivier "Twist" Gondry worked the flashing lights. *(Rings of bulbs around the tier edges: from memory of the video, unsourced.)*
- **Camera:** Gondry said "I don't think choreography should be shot in close-ups", so the video uses wide shots and long takes with few cuts (Wikipedia). *(A mostly frontal, slightly high camera with slow moves: unsourced.)* For the cover, a slow orbit or a fixed three-quarter view from above fits.
- **To stay clear of copying:** use five abstract groups (different colours and silhouettes) on concentric rings and one stair loop. Leave out helmets, the tracksuit-and-tiny-head look, skeleton and mummy costumes, the vinyl label and the music.

## 2. Getting the cel/anime look

- **Toon shading:** use `MeshToonMaterial` with a `gradientMap`, a 3- to 4-pixel `DataTexture` set to `NearestFilter` so the light falls into hard bands ([docs](https://threejs.org/docs/#api/en/materials/MeshToonMaterial), [example webgl_materials_toon](https://threejs.org/examples/#webgl_materials_toon)). Use one directional light plus a hemisphere light, and no shadow maps. Paint fake contact shadows instead: a dark blob decal under each figure, added as another instanced mesh. Cost: about the same as Lambert.
- **Outlines:**
  - **Inverted hull** is the cheapest. Draw a second copy of each mesh with `side: BackSide` and a flat dark colour, scaled out a little, or pushed out along the normals in `onBeforeCompile`. With InstancedMesh this is one extra draw call per body part, and it needs no extra full-screen pass, which matters most on phones. *(Standard technique, unsourced.)*
  - **Postprocessing outlines:** three's `OutlineEffect` (`three/examples/jsm/effects/OutlineEffect.js`, present locally) also uses the hull method, but it re-renders the whole scene. postprocessing's `OutlineEffect` (exported in 6.39.5) adds mask and edge-detection passes over the whole screen, which is too heavy on phones. Avoid both on mobile.
- **Bloom:** the brief asked SelectiveBloom versus threshold. `SelectiveBloomEffect` (exported in 6.39.5) needs a second render of the selected objects, while a plain `BloomEffect` with `luminanceThreshold` around 0.9 costs only its blur. Plain threshold bloom is cheaper: make the stage bulbs and the stair edges emissive and above 1.0 with `toneMapped: false`, and nothing else will reach the threshold. Use `mipmapBlur` with a lower resolution scale, or switch bloom off when the device is weak. *(Relative costs from how the effects are built, unsourced.)*
- **Painted depth:** use `scene.fog = new THREE.Fog(...)` in a dusk violet or teal, with a gradient backdrop on a large sphere or a CSS background behind a transparent canvas. That gives the Akira-like layered haze for free.
- **Grading:** postprocessing's `LUT3DEffect` with a small LUT, or a tiny custom `Effect` that lifts the shadows toward blue and pushes the highlights toward orange. Combine it with bloom in **one** `EffectPass` so the effects merge into one shader.

## 3. Figures

- **KayKit:** the characters are CC0 ("Creative Commons Zero v1.0 Universal" on [the itch page](https://kaylousberg.itch.io/kaykit-adventurers)), free download, 12 MB zip, FBX and glTF, one 1024 px gradient atlas texture. They animate with the free KayKit Character Animations. Commercial web use is allowed.
- **Quaternius:** each pack is CC0 or QAL. QAL only bars reselling, and neither needs attribution ([FAQ](https://quaternius.com/faq.html)). The per-pack page I tried returned 404, so read the licence .txt in the download.
- **three.js examples:** `Soldier.glb` is 2,160,468 B and `Xbot.glb` is 2,930,032 B (GitHub API, three.js `dev` branch). Both are Mixamo rigs, which fall under Adobe's terms, not an open licence *(not checked against Adobe's current terms)*. `RobotExpressive.glb` is 463,988 B and CC0 by Quaternius, per its README.
- **Recommendation: a procedural rig.** Build each figure from about 8 parts (torso, head, upper and lower leg ×2, arm ×2), each part one `InstancedMesh` of up to 40 instances. Each frame, compute the matrices in JS from a phase φ = 2π·(t·BPM/60)/stepsPerCycle, so the beat drives the walk.
  - **No foot sliding:** set the walk speed to step length × steps per second. At 121.3 BPM, one step per beat is 2.02 steps/s. With a stride of 0.6 units, the figure moves at 1.21 units/s. For a figure on a ring of radius r, the angular speed is ω = v/r, so outer rings need more steps per lap, not faster legs. Better still, plant feet properly: during the stance phase, hold the foot at its world position and solve the knee with a two-bone IK (law of cosines) to the hip.
  - **Stairs:** make the step depth equal to half the stride, so every footfall lands on a tread. The foot then goes up one riser height per step, and the hip follows a smoothed copy of the foot height. Glb clips can't do this without retargeting. The procedural rig gets it from the same IK.
  - **Cost:** 8 parts plus 8 hulls plus a blob-shadow mesh plus the stage is about 20 draw calls. Skinned glTF would be at least 40 draws, or a shared-skeleton workaround.

## 4. Phone performance

- `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))`. Create the renderer with `antialias: false` when bloom is on, or use `SMAA` only on desktop. Pass `powerPreference: "low-power"`.
- Render on demand: drive `requestAnimationFrame` yourself and stop the loop when the canvas is off screen (`IntersectionObserver`) or the tab is hidden (`document.visibilitychange`). Honour `prefers-reduced-motion` by showing the poster only. Optionally cap mobile at 30 fps.
- Draw calls: aim for 30 or fewer, under 50k triangles, no shadow maps, one `EffectPass`.
- **Next.js 16 static export:** a client component (`"use client"`) loads the scene with `dynamic(() => import('./Stage'), { ssr: false })`. The docs say `ssr: false` works only in client components and is an error in server components (`node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`, lines 66 and 94). three stays out of the first page load. Better still, call `import()` from an `IntersectionObserver` callback so three loads only when the cover is near the viewport.
- **Poster frame:** prerender a still (WebP/AVIF) in the same box, put it in plain `<img>` markup (there is no image optimisation in this export), and cross-fade to the canvas after the first frame renders. That keeps LCP on the image and leaves no layout shift.
- **Teardown:** on unmount, call `renderer.dispose()`, `composer.dispose()`, and dispose the geometries and materials.
