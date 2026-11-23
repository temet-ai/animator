// A fast chase: a small ship is pursued through an asteroid field, warps to a planet, then flies
// low through a city. 30 s loop in three sections. render(t) is a pure function of t: everything
// random is seeded at create, and positions come from tables built at create.
//   motion.ts  the hero's and the pursuers' paths, banking, speeds, near misses
//   camera.ts  the shots, the camera path, the shake, the shot name
//   world.ts   models, materials, recolouring, sky, city, planet, lights, post-processing
import * as THREE from "three";
import type { SceneModule } from "../../lib/contract";
import { actors, cameraInfo } from "../../lib/probes";
import { LOOP, SECTIONS, WRAP, poseHero, posePursuers, warpAt } from "./motion";
import { createRig, makeCamera } from "./camera";
import { createWorld, load, weights, type Assets } from "./world";

export { LOOP, SECTIONS };

function create(canvas: HTMLCanvasElement, opts: { small: boolean; view?: unknown; assets: unknown }) {
  const camera = makeCamera();
  const world = createWorld(canvas, opts, opts.assets as Assets, camera);
  const rig = createRig(camera);
  const { hero, pursuers } = world;
  let last: Record<string, unknown> = {};
  const hp = new THREE.Vector3();

  function render(t: number) {
    const lt = ((t % LOOP) + LOOP) % LOOP, tt = lt >= WRAP ? lt - LOOP : lt; // world time: the flash hides the wrap
    const wgt = weights(tt), warp = warpAt(lt);
    const bank = poseHero(hero, hp, tt, lt, warp);
    posePursuers(pursuers, world.tracers, hp, lt);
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
    probe: (name: string) => (name === "actors" ? actors(camera, [["hero", "hero", hero, 3], ...pursuers.map((s, i): [string, "opponent", THREE.Object3D, number] => ["pursuer" + i, "opponent", s, 3]), ...world.nearestRocks(hp, 3)]) : name === "camera" ? cameraInfo(camera, rig.shot()) : name === "models" ? { hero: hero.userData, pursuer: pursuers[0].userData } : name === "ship" ? last : name === "pursuers" ? pursuers.map((s) => s.position.toArray()) : undefined),
    dispose: world.dispose,
  };
}

const scene: SceneModule = { LOOP, SECTIONS: [12, 18], POSTER_T: 2.5, load, create };
export default scene;
