// The chase's guns, with lib/weapons.ts: the pursuers fire from the front ends of their two side
// pods (found in the model's geometry, not guessed), along their noses or leading the hero; every
// bolt is swept against the hero, the pursuers and every rock, stops at the first it meets and
// flashes there. All planned at create from motion.ts's pure poses, so any t can be drawn alone.
import * as THREE from "three";
import { createWeapons } from "../../lib/weapons";
import { NEAR_MISSES, heroMatrix, heroPos, nearMissAt, pursuerMatrix, pursuerPos, pursuersVisible } from "./motion";

/** the gun tips of a ship built by world.ts shipFrom (group space, nose -z): on each side, the most
 *  forward point of the hull in the band |x| = lo..hi of the half-width. Returns [left, right]. */
export function gunTips(ship: THREE.Object3D, lo: number, hi: number) {
  const pts: THREE.Vector3[] = [];
  ship.children.forEach((c) => { const m = c as THREE.Mesh; if (!m.isMesh || m.name === "jet") return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(a, i)); });
  const W = Math.max(...pts.map((p) => Math.abs(p.x)));
  return [-1, 1].map((side) => {
    let best: THREE.Vector3 | null = null;
    for (const p of pts) { const ax = (p.x * side) / W; if (ax < lo || ax > hi) continue; if (!best || p.z < best.z) best = p; }
    return (best ?? new THREE.Vector3(side * W * 0.4, 0, -1)).clone().add(new THREE.Vector3(0, 0, -0.15)); // just ahead of the tip, so a bolt starts outside the hull
  });
}

export interface RockCollider { p: THREE.Vector3; s: number }
export function createChaseWeapons(scene: THREE.Scene, hero: THREE.Object3D, pursuerModel: THREE.Object3D, rocks: RockCollider[], rocksUntil: number) {
  const w = createWeapons(scene, { color: "#ffb347", speed: 240, life: 1.3, length: 7, width: 0.12, impact: 1e-4 }); // no lib flash (a hard-edged sphere): explosions.ts bursts every hit (Dawid 11)
  const guns = gunTips(pursuerModel, 0.3, 0.55);
  for (let i = 0; i < 3; i++) w.shooter("pursuer" + i, (t) => pursuerMatrix(i, t), guns);
  // colliders: the ships as spheres on their lines, the rocks where they stand (only while the field exists)
  const far = new THREE.Vector3(0, -1e6, 0);
  w.collider("hero", (t) => heroPos(t), 2.6);
  for (let i = 0; i < 3; i++) w.collider("pursuer" + i, (t) => (pursuersVisible(t) ? pursuerPos(i, t) : far.clone()), 4.2);
  rocks.forEach((r, k) => w.collider("rock" + k, (t) => (t < rocksUntil ? r.p : far).clone(), r.s * 0.85));

  // the plan. Aimed shots lead the hero only when the lead is within 20 deg of the shooter's nose,
  // else they go straight along it (anim physics fails a shot over 25 deg off the nose).
  const nose = new THREE.Vector3(), M = new THREE.Matrix4(), to = new THREE.Vector3();
  const within = (i: number, t: number, target: THREE.Vector3, deg = 20) => { pursuerMatrix(i, t, M); nose.set(0, 0, -1).transformDirection(M); to.copy(target).sub(new THREE.Vector3().setFromMatrixPosition(M)).normalize(); return nose.dot(to) > Math.cos((deg * Math.PI) / 180); };
  // a pursuer holds fire while another pursuer is in its line (within 6 m of the first 80 m of it)
  const seg = new THREE.Vector3(), q2 = new THREE.Vector3();
  const lineClear = (i: number, t: number, target?: THREE.Vector3) => { pursuerMatrix(i, t, M); const from = new THREE.Vector3().setFromMatrixPosition(M);
    seg.copy(target ? target.clone().sub(from) : nose.set(0, 0, -1).transformDirection(M).multiplyScalar(80)); const L = Math.min(80, seg.length()); seg.normalize();
    for (let j = 0; j < 3; j++) { if (j === i) continue; q2.copy(pursuerPos(j, t + 0.15)).sub(from); const along = q2.dot(seg); if (along > 0 && along < L && q2.addScaledVector(seg, -along).length() < 6) return false; } return true; };
  // bursts at the hero through the asteroid field: three or four bolts each, the pursuers taking turns
  const bursts: [number, number][] = [[0.6, 0], [1.5, 1], [2.4, 2], [4.0, 0], [4.9, 1], [5.6, 2], [7.4, 1], [8.2, 0], [9.0, 2], [10.3, 1], [11.0, 0], [26.4, 1], [27.2, 0], [28.0, 2], [28.7, 1]];
  // Most go straight along the nose: a pursuer flies the hero's line a few metres off it, so those
  // bolts pass close beside the hero (near misses). Two bursts lead it and land on its hull.
  const AIMED = new Set([3, 9]);
  bursts.forEach(([t0, i], b) => { for (let k = 0; k < 4; k++) { const t = t0 + k * 0.085, aim = AIMED.has(b) && within(i, t, heroPos(t)); if (!lineClear(i, t, aim ? heroPos(t) : undefined)) continue; w.fire("pursuer" + i, t, { muzzle: k, ...(aim ? { aimAt: "hero" } : {}), spread: aim ? 0.01 : 0.04 }); } });
  // the near-miss rocks: after the hero slips past one, the nearest pursuer fires at it and it takes the hits
  NEAR_MISSES.forEach(([tt, side], n) => {
    const rk = nearMissAt(tt, side); let best = -1, bt = 0;
    for (let t = tt; t < tt + 1.2 && best < 0; t += 0.02) for (let i = 0; i < 3; i++) { const p = pursuerPos(i, t); const dz = p.z - rk.z; if (dz > 15 && dz < 45 && within(i, t, rk, 18) && lineClear(i, t, rk)) { best = i; bt = t; break; } }
    if (best >= 0) for (let k = 0; k < 3; k++) if (within(best, bt + k * 0.07, rk, 18)) w.fire("pursuer" + best, bt + k * 0.07, { muzzle: k, aimAt: "rock" + n });
  });
  return w;
}
