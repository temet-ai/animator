// The flight: speed table, the hero's path as functions of time, the hero's and pursuers' poses,
// the near misses, and the keep-out test the asteroid field is built with. Pure functions of t,
// tables built once at import.
//
// Every ship's attitude comes from its own motion (flightQuat): the nose along its velocity, and a
// coordinated-turn bank, the top tipped toward the turn by the sideways acceleration, so a ship
// banks into every turn and only as hard as it turns (anim physics "banks against the turn").
import * as THREE from "three";

export const LOOP = 30;
/** the one place the sections' times live; everything else reads these */
export const SECTIONS = { asteroids: [0, 12], warp: [12, 18], city: [18, 30] } as const;
export const WRAP = 29.75;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// ---- the flight: speed table, then the path as functions of time ------------------------------
export const speed = (t: number) => 40 + 180 * sm(12.2, 15.0, t) - 170 * sm(15.8, 18.4, t);
const DT = 0.005, T0 = -1;
const NT = Math.round((LOOP - T0) / DT) + 1;
const cum = new Float64Array(NT);
for (let i = 1; i < NT; i++) cum[i] = cum[i - 1] + speed(T0 + (i - 0.5) * DT) * DT;
const cum0 = cum[Math.round(-T0 / DT)];
export const zOf = (t: number) => { const f = (t - T0) / DT, i = clamp(Math.floor(f), 0, NT - 2); return -(mix(cum[i], cum[i + 1], f - i) - cum0); };
export const tOfZ = (z: number) => { let lo = 0, hi = NT - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (-(cum[m] - cum0) > z) lo = m; else hi = m; } return T0 + lo * DT; };
// the base line is a gentle drift (Dawid 12: the ships swayed on a constant sine weave); the
// hero's real lateral moves are the evasions below, each caused by a shot or a rock
const ampX = (t: number) => 3.5 - 2 * sm(12.5, 14.5, t) + 4 * sm(17.8, 19.5, t);
export const pathX = (t: number) => ampX(t) * (0.7 * Math.sin(0.8 * t) + 0.3 * Math.sin(2.1 * t + 1));
export const pathY = (t: number) => mix(1.5 * Math.sin(0.7 * t), 4 + 1.4 * Math.sin(0.9 * t), sm(17, 18.5, t));
export const pathAt = (t: number, out = new THREE.Vector3()) => out.set(pathX(t), pathY(t), zOf(t));

/** how far into the warp the hero is, 0 to 1: it stretches the jet, the streaks, the fov and the shake */
export const warpAt = (lt: number) => sm(11.8, 13.4, lt) * (1 - sm(16.5, 17.8, lt));

// ---- attitude from motion ----------------------------------------------------------------------
// G is a stand-in for the lift a ship turns against: higher than 9.81 so a weave reads as a bank, not a roll onto its side
const G = 20, H = 1 / 30, MAX_ROLL = 0.8;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _m = new THREE.Matrix4();
/** nose (-z) along the velocity of pos(t), the top tipped toward the turn by the sideways acceleration (a coordinated turn), roll capped at 46 deg */
export function flightQuat(pos: (t: number, out: THREE.Vector3) => THREE.Vector3, t: number, out = new THREE.Quaternion(), maxRoll = MAX_ROLL, accW = 1, bias = 0) {
  pos(t - H, _a); pos(t, _b); pos(t + H, _c);
  _f.subVectors(_c, _a); if (_f.lengthSq() < 1e-8) _f.set(0, 0, -1); _f.normalize();
  const acc = _u.copy(_c).add(_a).addScaledVector(_b, -2).divideScalar(H * H);
  acc.addScaledVector(_f, -acc.dot(_f)); // only the part across the flight turns the ship
  _r.crossVectors(_f, new THREE.Vector3(0, 1, 0)); if (_r.lengthSq() < 1e-6) _r.set(1, 0, 0); _r.normalize(); // the ship's right when level
  const level = _b.crossVectors(_r, _f).normalize(); // its top when level
  // sideways pull against gravity's stand-in (never below half of it, so a dive cannot flip the ship), eased into the cap so a hard break never snaps against it
  // accW scales the turn's bank; bias (radians, + tips the top right) is added on top, before the cap
  const roll = maxRoll * Math.tanh((accW * Math.atan2(acc.dot(_r), Math.max(G * 0.5, G + acc.dot(level))) + bias) / maxRoll);
  const up = level.multiplyScalar(Math.cos(roll)).addScaledVector(_r, Math.sin(roll));
  const right = _r.crossVectors(_f, up).normalize();
  _m.makeBasis(right, up, _f.negate()); out.setFromRotationMatrix(_m);
  return out;
}
/** the roll angle of a flightQuat about the nose, + when the top tips right (the camera leans with it) */
export function rollOf(q: THREE.Quaternion) { const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q), f = new THREE.Vector3(0, 0, -1).applyQuaternion(q), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(); return Math.asin(clamp(up.dot(r), -1, 1)); }

// ---- evasion (Dawid 12): a move with a cause and a shape, not a wobble -------------------------
// One evasive move over its own time tau (s), as a fraction of its full throw: a small lean the
// other way (anticipation, 0-0.16 s), the hard break (0.16-0.6 s), a short hold, the return with a
// little overshoot, and the settle (gone by 1.75 s). Each piece is a quintic ease between keys, so
// velocity and acceleration are continuous and the break stays under 15 g.
const JK: [number, number][] = [[0, 0], [0.16, -0.14], [0.6, 1], [0.78, 0.92], [1.55, -0.1], [1.9, 0]];
export const JINK_LEN = 1.9;
const q5 = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
export function jinkShape(tau: number) {
  if (tau <= 0 || tau >= JINK_LEN) return 0;
  let i = 0; while (tau > JK[i + 1][0]) i++;
  const [t0, v0] = JK[i], [t1, v1] = JK[i + 1];
  return mix(v0, v1, q5((tau - t0) / (t1 - t0)));
}
/** the hero's evasions: [start, dx, dy, cause]. A burst's bolts leave at its time; the hero starts
 *  0.3 s before (it sees the pursuer line up), so it is mid-break as they pass, and breaks away from
 *  the shooter's side (pursuer0 flies left and above it, pursuer1 right and below, pursuer2 above).
 *  A near-miss rock: the break peaks as the hero passes it (0.15 s after its time), away from it. */
export const HERO_EVASIONS: [number, number, number, string][] = [
  [0.30, 3.0, -1.0, "pursuer0 burst 0.6 s: break right and down"],
  [2.55, -3.2, -0.6, "pursuer2 burst 2.4 s and the 3.2 s rock on the right: break left"],
  [3.70, 3.0, -1.0, "pursuer0 burst 4.0 s (aimed): break right and down, still clipped"],
  [5.30, -1.2, -2.8, "pursuer2 burst 5.6 s from above: dive left"],
  [6.40, 3.2, 0.4, "the 6.8 s rock on the left: break right"],
  [7.90, 2.8, -1.2, "pursuer0 burst 8.2 s: break right and down"],
  [9.10, -3.2, 0.4, "the 9.5 s rock on the right: break left"],
  [10.0, -2.6, 1.4, "pursuer1 burst 10.3 s (aimed): break left and up, still clipped"],
  [26.1, -1.8, 1.2, "pursuer1 burst 26.4 s in the canyon: jink left and up"],
  [27.7, 1.4, -1.0, "pursuer2 burst 28.0 s from above: jink right and down"],
];
/** the hero's offset from its base line at tt: the sum of its evasions */
export function heroJink(tt: number, out = new THREE.Vector3()) {
  out.set(0, 0, 0);
  for (const [s, dx, dy] of HERO_EVASIONS) { const k = jinkShape(tt - s); if (k) { out.x += dx * k; out.y += dy * k; } }
  return out;
}
/** the hero's pose at world time tt: position (base line plus evasions), attitude */
const _j = new THREE.Vector3();
export const heroPos = (tt: number, out = new THREE.Vector3()) => pathAt(tt, out).add(heroJink(tt, _j));
// in a break the hero rolls into the way it is sliding (up to 72 deg) and rolls out as it settles:
// one roll per move, not a roll that flips with every change of pull. The turn's own bank is kept at 0.6.
const _j1 = new THREE.Vector3(), _j2 = new THREE.Vector3(), JV = 0.07; // rad of roll per m/s of sideways slide
export const heroQuat = (tt: number, out = new THREE.Quaternion()) => {
  const vx = (heroJink(tt + 0.01, _j1).x - heroJink(tt - 0.01, _j2).x) / 0.02;
  return flightQuat(heroPos, tt, out, 1.25, 0.6, JV * vx);
};

/** the three near misses in the asteroid section: [world time, side]. A rock sits 6.4 m to that side of the hero's path. */
export const NEAR_MISSES = [[3.2, 1], [6.8, -1], [9.5, 1]];
export const NEAR_MISS_R = 2.4;
export function nearMissAt(tt: number, side: number, out = new THREE.Vector3()) { const c = pathAt(tt); return out.set(c.x + side * 6.4, c.y + 0.5, c.z - 6); }
const NEAR = NEAR_MISSES.map(([tt, s]) => nearMissAt(tt, s));

// ---- pursuers -----------------------------------------------------------------------------------
// They fly the hero's own line, behind it: z is the hero's z plus a distance d(t), x and y are the
// hero's path where it was when it passed that z. d closes 26 -> 14 m over the asteroids, opens while
// they are lost in the warp, and closes again as they re-enter the city at 25.8 s.
export const PURSUER_R = 3;
const PD0 = [22, 28, 34], PD1 = [14, 19, 24], OX = [-4.5, 4.5, 0], OY = [1.5, -1.5, 5.5];
const distOf = (i: number, tt: number) => mix(PD0[i], PD1[i], sm(0, 12, tt)) + 45 * sm(13, 16, tt) - 30 * sm(25, 28.5, tt) + 1.5 * Math.sin(tt * 0.9 + i * 2.1);
const baseOf = (i: number, tt: number, out: THREE.Vector3) => {
  const d = distOf(i, tt), lag = d / Math.max(40, speed(tt));
  // lost in the warp they fly high, out of the city's street, and dive back in as they re-enter at 25.8 s
  const hide = 30 * sm(12.5, 14, tt) * (1 - sm(24.3, 26.5, tt));
  // no wobble of their own (Dawid 12): they fly the hero's base line; their lateral moves are the rock dodges below
  return out.set(pathX(tt - lag) + OX[i], pathY(tt - lag) + OY[i] + hide, zOf(tt) + d);
};
// dodges: as a pursuer reaches a near-miss rock it breaks away from it with the same evasive shape as
// the hero (lean, break, hold, settle), peaking as it passes, so it never touches it and banks hard
const DODGE: { i: number; t: number; dir: THREE.Vector3; amt: number }[] = [];
{
  const p = new THREE.Vector3();
  for (let i = 0; i < 3; i++) NEAR.forEach((rk) => {
    let best = 1e9, bt = 0; for (let t = 0; t < 12.5; t += 0.01) { baseOf(i, t, p); const dz = Math.abs(p.z - rk.z); if (dz < best) { best = dz; bt = t; } }
    baseOf(i, bt, p); const lat = new THREE.Vector3(p.x - rk.x, p.y - rk.y, 0), gap = lat.length() - NEAR_MISS_R - PURSUER_R;
    if (gap < 2.5) { if (lat.lengthSq() < 1e-4) lat.set(0, 1, 0); DODGE.push({ i, t: bt, dir: lat.normalize(), amt: clamp(3.2 - gap, 1.6, 4) }); }
  });
}
export function pursuerPos(i: number, tt: number, out = new THREE.Vector3()) {
  baseOf(i, tt, out);
  for (const d of DODGE) if (d.i === i) { const k = jinkShape((tt - d.t) / 1.3 + 0.6); if (k) { out.x += d.dir.x * d.amt * k; out.y += d.dir.y * d.amt * k; } }
  return out;
}
export const pursuerQuat = (i: number, tt: number, out = new THREE.Quaternion()) => flightQuat((t, o) => pursuerPos(i, t, o), tt, out, 1.1);
/** pursuers are seen in the asteroids and again from 25.8 s in the city */
export const pursuersVisible = (lt: number) => lt < 12.85 || lt >= 25.8;

// ---- keep-out: where the asteroid field may not put a rock -------------------------------------
// every ship's line through the asteroid section (sampled), and the camera's track, which the scene
// records into CAMERA_TRACK before the field is built
export const CAMERA_TRACK: THREE.Vector3[] = [];
const SHIP_TRACK: { p: THREE.Vector3; r: number }[] = [];
for (let t = -0.3; t < 13; t += 0.04) { SHIP_TRACK.push({ p: heroPos(t), r: 3 }); for (let i = 0; i < 3; i++) SHIP_TRACK.push({ p: pursuerPos(i, t), r: PURSUER_R }); }
/** may a rock of radius s sit at p? Clear of every ship's line by 1.5 m and of the camera by 2 m */
export function clearOfFlight(p: THREE.Vector3, s: number) {
  for (const k of SHIP_TRACK) if (Math.abs(k.p.z - p.z) < s + 6 && k.p.distanceTo(p) < s + k.r + 1.5) return false;
  for (const c of CAMERA_TRACK) if (Math.abs(c.z - p.z) < s + 3 && c.distanceTo(p) < s + 2) return false;
  return true;
}

// ---- posing the objects ------------------------------------------------------------------------
const _q = new THREE.Quaternion();
/** put the hero on the path, nose along its flight, banked by its turn, jet long in the warp. Returns the bank (the camera leans with it). */
export function poseHero(hero: THREE.Object3D, hp: THREE.Vector3, tt: number, lt: number, warp: number) {
  heroPos(tt, hp); hero.position.copy(hp); heroQuat(tt, hero.quaternion);
  // the engine flickers a little, and stretches in the warp
  (hero.getObjectByName("jet") as THREE.Mesh).scale.set(1, 1, 0.7 + 0.45 * warp + 0.08 * Math.sin(lt * 41) + 0.05 * Math.sin(lt * 67 + 1));
  // the camera leans with the base line's turns, not with the jinks, so a break reads against a steady frame
  return -rollOf(flightQuat(pathAt, tt, _q));
}

/** the pursuers fly their own lines (pursuerPos), banked by their turns; the old tracer bars are retired (shots come from weapons.ts) */
export function posePursuers(pursuers: THREE.Object3D[], tracers: THREE.InstancedMesh | null, _hp: THREE.Vector3, lt: number, tt: number) {
  const vis = pursuersVisible(lt);
  pursuers.forEach((s, i) => { pursuerPos(i, tt, s.position); pursuerQuat(i, tt, s.quaternion); s.visible = vis; s.scale.setScalar(1.5);
    const jet = s.getObjectByName("jet") as THREE.Mesh | undefined; if (jet) jet.scale.set(1, 1, 0.8 + 0.1 * Math.sin(lt * 37 + i * 2)); });
  if (tracers) { tracers.count = 0; tracers.visible = false; }
}

/** a ship's world matrix at world time tt, for weapons.ts (the shooters' poses) */
export const heroMatrix = (tt: number, out = new THREE.Matrix4()) => out.compose(heroPos(tt), heroQuat(tt, _q), new THREE.Vector3(1, 1, 1));
export const pursuerMatrix = (i: number, tt: number, out = new THREE.Matrix4()) => out.compose(pursuerPos(i, tt), pursuerQuat(i, tt, _q), new THREE.Vector3(1.5, 1.5, 1.5));
