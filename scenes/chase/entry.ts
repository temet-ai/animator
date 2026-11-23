// A fast chase: a small ship is pursued through an asteroid field, warps to a planet, then flies
// low through a city. 30 s loop in three sections. render(t) is a pure function of t: everything
// random is seeded at create, and positions come from tables built at create.
//   motion.ts  the hero's and the pursuers' paths, banking, speeds, near misses
//   camera.ts  the shots, the camera path, the shake, the shot name
//   world.ts   models, materials, recolouring, sky, city, planet, lights, post-processing
import * as THREE from "three";
import type { SceneModule } from "../../lib/contract";
import { actors, cameraInfo } from "../../lib/probes";
import { CAMERA_TRACK, LOOP, SECTIONS, WRAP, poseHero, posePursuers, warpAt } from "./motion";
import { createChaseWeapons } from "./weapons";
import { createDebris } from "./debris";
import { createExplosions } from "./explosions";
import { createRig, makeCamera } from "./camera";
import { createWorld, load, weights, type Assets } from "./world";

export { LOOP, SECTIONS };

function create(canvas: HTMLCanvasElement, opts: { small: boolean; view?: unknown; assets: unknown }) {
  const camera = makeCamera();
  const rig = createRig(camera);
  // the camera's track over the asteroid section, so the field keeps its rocks off the lens (motion.ts clearOfFlight)
  if (!CAMERA_TRACK.length) { const o = new THREE.Object3D(), j = new THREE.Mesh(); j.name = "jet"; o.add(j); const p = new THREE.Vector3();
    for (let lt = 0; lt < 30; lt += 0.02) { const tt = lt >= WRAP ? lt - LOOP : lt; if (tt > 12.9) continue; const b = poseHero(o, p, tt, lt, warpAt(lt)); rig.aim(lt, p, b, warpAt(lt), weights(tt).c); CAMERA_TRACK.push(camera.position.clone()); } }
  const world = createWorld(canvas, opts, opts.assets as Assets, camera);
  const { hero, pursuers } = world;
  const weapons = createChaseWeapons(world.scene, hero, world.pursuerModel, world.rocks, world.rocksUntil);
  const debris = createDebris(world.scene);
  const booms = createExplosions(world.scene, weapons.probe(0).flatMap((s) => (s.hit ? [s.hit] : [])), world.rocks, world.blast, world.shatter);
  let wt = 0;
  let last: Record<string, unknown> = {};
  const hp = new THREE.Vector3();

  function render(t: number) {
    const lt = ((t % LOOP) + LOOP) % LOOP, tt = lt >= WRAP ? lt - LOOP : lt; // world time: the flash hides the wrap
    const wgt = weights(tt), warp = warpAt(lt);
    const bank = poseHero(hero, hp, tt, lt, warp);
    posePursuers(pursuers, world.tracers, hp, lt, tt);
    weapons.update(tt); debris.update(tt); booms.update(tt); wt = tt;
    rig.aim(lt, hp, bank, warp, wgt.c);
    const fl = world.look(lt, tt, wgt, warp);
    last = { t: lt, tt, hero: hp.toArray(), camera: camera.position.toArray(), flash: fl, warp, rocks: world.rockCount };
    world.draw();
  }
  return {
    render,
    lower: world.lower,
    resize: world.resize,
    stats: () => ({ ...world.stats(), ...last }),
    probe: (name: string) => (name === "actors" ? actors(camera, [["hero", "hero", hero, 3], ...pursuers.map((s, i): [string, "opponent", THREE.Object3D, number] => ["pursuer" + i, "opponent", s, 3]), ...world.nearestRocks(hp, 3)]) : name === "camera" ? cameraInfo(camera, rig.shot()) : name === "models" ? { hero: hero.userData, pursuer: pursuers[0].userData } : name === "ship" ? last : name === "pursuers" ? pursuers.map((s) => s.position.toArray()) : name === "shots" ? weapons.probe(wt) : name === "explosions" ? booms.probe(wt) : undefined),
    dispose: world.dispose,
  };
}

const scene: SceneModule = { LOOP, SECTIONS: [12, 18], POSTER_T: 2.5, load, create };
export default scene;
