// The flight: speed table, the hero's path as functions of time, the hero's pose, the pursuers and
// their tracers, the near misses. Pure functions of t, tables built once at import.
import * as THREE from "three";

export const LOOP = 30;
/** the one place the sections' times live; everything else reads these */
export const SECTIONS = { asteroids: [0, 12], warp: [12, 18], city: [18, 30] } as const;
export const WRAP = 29.75;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// ---- the flight: speed table, then the path as functions of time ------------------------------
const speed = (t: number) => 40 + 180 * sm(12.2, 15.0, t) - 170 * sm(15.8, 18.4, t);
const DT = 0.005, T0 = -1;
const NT = Math.round((LOOP - T0) / DT) + 1;
const cum = new Float64Array(NT);
for (let i = 1; i < NT; i++) cum[i] = cum[i - 1] + speed(T0 + (i - 0.5) * DT) * DT;
const cum0 = cum[Math.round(-T0 / DT)];
export const zOf = (t: number) => { const f = (t - T0) / DT, i = clamp(Math.floor(f), 0, NT - 2); return -(mix(cum[i], cum[i + 1], f - i) - cum0); };
export const tOfZ = (z: number) => { let lo = 0, hi = NT - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (-(cum[m] - cum0) > z) lo = m; else hi = m; } return T0 + lo * DT; };
const ampX = (t: number) => 7 - 5.5 * sm(12.5, 14.5, t) + 4 * sm(17.8, 19.5, t);
export const pathX = (t: number) => ampX(t) * (0.7 * Math.sin(0.8 * t) + 0.3 * Math.sin(2.1 * t + 1));
export const pathY = (t: number) => mix(3 * Math.sin(1.1 * t), 4 + 1.4 * Math.sin(0.9 * t), sm(17, 18.5, t));
export const pathAt = (t: number, out = new THREE.Vector3()) => out.set(pathX(t), pathY(t), zOf(t));

/** how far into the warp the hero is, 0 to 1: it stretches the jet, the streaks, the fov and the shake */
export const warpAt = (lt: number) => sm(11.8, 13.4, lt) * (1 - sm(16.5, 17.8, lt));

/** the three near misses in the asteroid section: [world time, side]. A rock sits 6.4 m to that side of the hero's path. */
export const NEAR_MISSES = [[3.2, 1], [6.8, -1], [9.5, 1]];
export function nearMissAt(tt: number, side: number, out = new THREE.Vector3()) { const c = pathAt(tt); return out.set(c.x + side * 6.4, c.y + 0.5, c.z - 6); }

/** put the hero on the path: yaw into the turn, bank into it, pitch with the climb, jet long in the warp. Returns the bank (the camera leans with it). */
export function poseHero(hero: THREE.Object3D, hp: THREE.Vector3, tt: number, lt: number, warp: number) {
  pathAt(tt, hp); const bank = clamp(-(pathX(tt + 0.06) - pathX(tt - 0.06)) / 0.12 * 0.07, -0.6, 0.6), pitch = clamp((pathY(tt + 0.06) - pathY(tt - 0.06)) / 0.12 * 0.05, -0.3, 0.3);
  hero.position.copy(hp); const yaw = -Math.atan2(pathX(tt + 0.06) - pathX(tt - 0.06), Math.max(1, zOf(tt - 0.06) - zOf(tt + 0.06))); hero.rotation.set(pitch, yaw, bank, "YXZ");
  (hero.getObjectByName("jet") as THREE.Mesh).scale.set(1, 1, 0.7 + 0.45 * warp + 0.1 * Math.sin(lt * 40));
  return bank;
}

// metres behind the hero: 26 to 14 over the asteroid section, never closer than 14; spread wide so no wing overlaps the hero's hull
const PD0 = [26, 24, 22], PD1 = [18, 16, 14], PX = [5, 16, 10.5], PY = [1.5, -2, 7];
const dummy = new THREE.Object3D();
/** the pursuers share the hero's path with a z offset; the tracers run from them toward the hero */
export function posePursuers(pursuers: THREE.Object3D[], tracers: THREE.InstancedMesh, hp: THREE.Vector3, lt: number) {
  const pvis = lt < 12.85 || (lt >= 25.8 && lt < WRAP) || lt >= WRAP ? 1 : 0;
  pursuers.forEach((s, i) => { const d = mix(PD0[i], PD1[i], sm(0, 12, lt)); s.position.set(hp.x, hp.y, hp.z + d); s.position.x += PX[i] + 1.2 * Math.sin(lt * 1.7 + i); s.position.y += PY[i] + 0.6 * Math.sin(lt * 2.3 + i * 2);
    s.rotation.set(0, 0, -0.25 * Math.sin(lt * 1.7 + i)); s.visible = !!pvis; s.scale.setScalar(1.5); });
  for (let i = 0; i < 6; i++) { const ph = (lt * 1.3 + i / 6) % 1, src = pursuers[i % 3].position; dummy.position.set(mix(src.x, hp.x + (i % 2 ? 9 : 7), ph * 0.8), mix(src.y, hp.y + 2, ph * 0.8), mix(src.z - 3, hp.z + 10, ph * 0.8)); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(pvis ? 1 : 0.0001); dummy.updateMatrix(); tracers.setMatrixAt(i, dummy.matrix); }
  tracers.instanceMatrix.needsUpdate = true;
}
