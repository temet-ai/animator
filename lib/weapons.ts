// Shots that leave a gun and hit things, as a pure function of t (lib/contract.ts).
//
// A shot is fired at t0 from a muzzle on its shooter (a point in the shooter's local frame, nose
// -z), straight along the shooter's nose or leading a moving target. At time t the bolt is at
// from + dir * speed * (t - t0). Hits are found by sweeping the bolt's path against every collider
// (a moving sphere) from t0 to t, so the first thing on the line of fire is what gets hit, and the
// bolt stops there. Impacts flash and throw sparks from the hit point. Nothing is carried between
// frames, so any t can be drawn on its own.
//
//   const w = createWeapons(scene, { color: "#ffd27a" });
//   w.shooter("hero", (t) => heroMatrixAt(t), [new THREE.Vector3(1.2, 0, -2), new THREE.Vector3(-1.2, 0, -2)]);
//   w.collider("rock3", (t) => rockCentreAt(3, t), 2.1);
//   w.collider("hero", (t) => heroCentreAt(t), 2.4);
//   w.fire("pursuer0", 6.2, { aimAt: "hero" });           // one shot; or w.burst(...)
//   render(t) { ...pose everything...; w.update(t); }
//   probe: (n) => n === "shots" ? w.probe(t) : ...
import * as THREE from "three";

type Pose = (t: number) => THREE.Matrix4;
type Centre = (t: number) => THREE.Vector3;
interface Shooter { name: string; pose: Pose; muzzles: THREE.Vector3[] }
interface Collider { name: string; centre: Centre; radius: number }
interface Planned { shooter: string; t0: number; muzzle: number; aimAt?: string; spread: number }
export interface ShotInfo {
  shooter: string; t0: number;
  from: number[]; dir: number[];
  /** the shooter's nose at t0, for checking that guns fire forward */
  nose: number[];
  /** where the bolt is now, or null when it has not been fired or is gone */
  pos: number[] | null;
  hit: { name: string; t: number; point: number[] } | null;
}

export interface WeaponOptions {
  color?: THREE.ColorRepresentation;
  /** metres per second */
  speed?: number;
  /** seconds a bolt lives when it hits nothing */
  life?: number;
  /** bolt length and thickness, metres */
  length?: number; width?: number;
  /** seconds an impact flash lasts */
  impact?: number;
  maxBolts?: number;
}

export function createWeapons(scene: THREE.Scene, opt: WeaponOptions = {}) {
  const speed = opt.speed ?? 220, life = opt.life ?? 1.4, L = opt.length ?? 3.2, Wd = opt.width ?? 0.14, impactT = opt.impact ?? 0.35, max = opt.maxBolts ?? 96;
  const color = new THREE.Color(opt.color ?? "#ffd27a");
  const shooters = new Map<string, Shooter>(), colliders: Collider[] = [], plan: Planned[] = [];

  // a bolt: a bright core inside a softer glow, both stretched along +z, drawn additively
  const boltGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2);
  const core = new THREE.InstancedMesh(boltGeo, new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color("#ffffff"), 0.6), toneMapped: false }), max);
  const glow = new THREE.InstancedMesh(boltGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), max);
  const flashGeo = new THREE.SphereGeometry(1, 16, 12);
  const flash = new THREE.InstancedMesh(flashGeo, new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color("#ffffff"), 0.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), max);
  const spark = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.6), new THREE.MeshBasicMaterial({ color, toneMapped: false }), max * 6);
  for (const m of [core, glow, flash, spark]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

  const noseAt = (s: Shooter, t: number) => new THREE.Vector3(0, 0, -1).transformDirection(s.pose(t));
  const muzzleAt = (s: Shooter, i: number, t: number) => s.muzzles[i % s.muzzles.length].clone().applyMatrix4(s.pose(t));
  // a fixed per-shot wobble so a burst doesn't fly in one line; seeded by index, never random at render
  const jitter = (i: number) => { const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12345.678; return [a - Math.floor(a) - 0.5, b - Math.floor(b) - 0.5]; };

  function solve(p: Planned, i: number) {
    const s = shooters.get(p.shooter); if (!s) throw new Error(`no shooter ${p.shooter}`);
    const from = muzzleAt(s, p.muzzle, p.t0), nose = noseAt(s, p.t0);
    let dir = nose.clone();
    if (p.aimAt) {
      // lead the target: where it will be when a bolt reaches it (two passes are enough)
      const c = colliders.find((k) => k.name === p.aimAt); if (!c) throw new Error(`no collider ${p.aimAt}`);
      let tt = p.t0; for (let k = 0; k < 2; k++) tt = p.t0 + c.centre(tt).distanceTo(from) / speed;
      dir = c.centre(tt).clone().sub(from).normalize(); // clone: a collider may hand back its own vector
    }
    if (p.spread) { const [a, b] = jitter(i); const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(side, dir); dir.addScaledVector(side, a * p.spread).addScaledVector(up, b * p.spread).normalize(); }
    // sweep: the first collider (not the shooter) the bolt's tip meets, checked every 1/240 s
    let hit: (ShotInfo["hit"] & { rel: number[] }) | null = null;
    for (let tt = p.t0; tt <= p.t0 + life && !hit; tt += 1 / 240) {
      const tip = from.clone().addScaledVector(dir, speed * (tt - p.t0));
      for (const c of colliders) {
        if (c.name === p.shooter) continue;
        const cc = c.centre(tt);
        if (tip.distanceTo(cc) < c.radius) { hit = { name: c.name, t: tt, point: cc.clone().add(tip.clone().sub(cc).setLength(c.radius)).toArray(), rel: tip.clone().sub(cc).setLength(c.radius * 0.8).toArray() }; break; }
      }
    }
    return { from, dir, nose, hit };
  }
  let solved: ReturnType<typeof solve>[] | null = null;
  const all = () => (solved ??= plan.map(solve));

  return {
    shooter(name: string, pose: Pose, muzzles: THREE.Vector3[]) { shooters.set(name, { name, pose, muzzles }); solved = null; },
    collider(name: string, centre: Centre, radius: number) { colliders.push({ name, centre, radius }); solved = null; },
    /** one shot from one muzzle (muzzles are used in turn when not given) */
    fire(shooter: string, t0: number, o: { aimAt?: string; muzzle?: number; spread?: number } = {}) {
      plan.push({ shooter, t0, muzzle: o.muzzle ?? plan.filter((p) => p.shooter === shooter).length, aimAt: o.aimAt, spread: o.spread ?? 0 }); solved = null;
    },
    /** `count` shots `every` seconds apart from t0, alternating muzzles */
    burst(shooter: string, t0: number, count: number, every: number, o: { aimAt?: string; spread?: number } = {}) {
      for (let k = 0; k < count; k++) this.fire(shooter, t0 + k * every, { ...o, muzzle: k });
    },
    update(t: number) {
      const sol = all(); let nb = 0, nf = 0, ns = 0;
      sol.forEach((s, i) => {
        const p = plan[i], age = t - p.t0; if (age < 0) return;
        const end = s.hit ? s.hit.t - p.t0 : life;
        if (age <= end) {
          // the bolt: its tail trails the tip by up to L, never behind the muzzle
          const tipD = speed * age, len = Math.min(L, tipD);
          P.copy(s.from).addScaledVector(s.dir, tipD - len / 2);
          Q.setFromUnitVectors(Z, s.dir);
          if (nb < max) { core.setMatrixAt(nb, M.compose(P, Q, S.set(Wd, Wd, len))); glow.setMatrixAt(nb, M.compose(P, Q, S.set(Wd * 3, Wd * 3, len * 1.1))); nb++; }
        }
        // the muzzle flash: a small burst at the gun as the bolt leaves, riding with the shooter
        if (age < 0.06 && nf < max) { const sh = shooters.get(p.shooter)!; flash.setMatrixAt(nf++, M.compose(muzzleAt(sh, p.muzzle, t), Q.identity(), S.setScalar(0.5 + 0.6 * (1 - age / 0.06)))); }
        if (s.hit && t >= s.hit.t && t - s.hit.t < impactT) {
          // the flash rides on what was hit (a ship flies on; the flash stays on its hull)
          const k = (t - s.hit.t) / impactT, c = colliders.find((q) => q.name === s.hit!.name), hp = c ? c.centre(t).clone().add(new THREE.Vector3(...s.hit.rel)) : new THREE.Vector3(...s.hit.point);
          if (nf < max) flash.setMatrixAt(nf++, M.compose(hp, Q.identity(), S.setScalar(0.4 + 2.2 * k)));
          for (let j = 0; j < 6 && ns < max * 6; j++) {
            const [a, b] = jitter(i * 7 + j), d = new THREE.Vector3(a, b, (a * b) * 2).normalize().addScaledVector(s.dir, -0.8).normalize();
            spark.setMatrixAt(ns++, M.compose(hp.clone().addScaledVector(d, 9 * (t - s.hit.t)), Q.setFromUnitVectors(Z, d), S.set(1, 1, 1 - k)));
          }
        }
      });
      core.count = glow.count = nb; flash.count = nf; spark.count = ns;
      (flash.material as THREE.MeshBasicMaterial).opacity = 0.9;
      for (const m of [core, glow, flash, spark]) m.instanceMatrix.needsUpdate = true;
    },
    probe(t: number): ShotInfo[] {
      return all().map((s, i) => {
        const p = plan[i], age = t - p.t0, end = s.hit ? s.hit.t - p.t0 : life;
        const pos = age >= 0 && age <= end ? s.from.clone().addScaledVector(s.dir, speed * age).toArray() : null;
        const r = (v: number[]) => v.map((n) => +n.toFixed(3));
        return { shooter: p.shooter, t0: p.t0, from: r(s.from.toArray()), dir: r(s.dir.toArray()), nose: r(s.nose.toArray()), pos: pos && r(pos), hit: s.hit && { name: s.hit.name, t: s.hit.t, point: r(s.hit.point) } };
      });
    },
    dispose() { for (const m of [core, glow, flash, spark]) { scene.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } },
  };
}
