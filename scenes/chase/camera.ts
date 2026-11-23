// The camera: a shot list (a new shot every 2 to 4 s, brief.md), each shot placed against a smoothed
// hero point so the hero's own swerves never jerk the lens, a soft safe-frame that keeps the hero
// inside the frame, a rotational shake at speed (rotation, so the position stays smooth), the fov,
// and the name of the shot it is in (for the probe).
import * as THREE from "three";
import { WRAP, clamp, heroJink, mix, pathX, pathY } from "./motion";

export const SHOTS: [number, number, string][] = [[0, 3, "open"], [3, 6, "side"], [6, 9, "lookback"], [9, 12.6, "overhead"], [12.6, 14.6, "warp-in"], [14.6, 16.6, "planet-pass"], [16.6, 18.6, "descent"], [18.6, 21, "city-chase"], [21, 23.3, "street"], [23.3, 25.8, "side-city"], [25.8, 27.8, "close"], [27.8, 30, "wide"]];

/** the planet lies ahead of the hero along this direction for the whole warp, so every warp shot looks toward it (Dawid 7: it comes into view once and stays) */
export const PLANET_DIR = new THREE.Vector3(0.2, 0.1, -1).normalize();

export const makeCamera = () => new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 30000);

/** quintic ease: velocity and acceleration both start and end at zero, so an eased move never jerks */
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
/** the hero's path with its swerves averaged over 0.6 s (x and y; z is already smooth) */
const SM = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3], SW = [1, 2, 3, 4, 3, 2, 1];
function smoothed(tt: number, out: THREE.Vector3) {
  let x = 0, y = 0, w = 0; for (let i = 0; i < SM.length; i++) { x += pathX(tt + SM[i]) * SW[i]; y += pathY(tt + SM[i]) * SW[i]; w += SW[i]; }
  return out.set(x / w - pathX(tt), y / w - pathY(tt), 0);
}
/** how much of the hero's evasions the lens follows: 35 % of them averaged over 1.2 s, so a break
 *  shows as the hero darting across the frame (Dawid 12), not as the whole frame lurching */
const JM = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6], JW = [1, 2, 3, 4, 3, 2, 1], _jk = new THREE.Vector3();
function jinkFollow(tt: number, out: THREE.Vector3) {
  out.copy(heroJink(tt, _jk)).negate(); let w = 0; const acc = new THREE.Vector3();
  for (let i = 0; i < JM.length; i++) { acc.addScaledVector(heroJink(tt + JM[i], _jk), JW[i]); w += JW[i]; }
  return out.addScaledVector(acc, 0.35 / w);
}

export function createRig(camera: THREE.PerspectiveCamera) {
  const P = new THREE.Vector3(), L = new THREE.Vector3(), hs = new THREE.Vector3(), d = new THREE.Vector3(), h = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const qy = new THREE.Quaternion(), ax = new THREE.Vector3();
  let shotName = "";
  const rel = (v: THREE.Vector3, x: number, y: number, z: number) => v.set(hs.x + x, hs.y + y, hs.z + z);
  const toward = (v: THREE.Vector3, k: number) => v.copy(hs).addScaledVector(PLANET_DIR, k);
  /** the opening framing (also where the closing swing lands): low front three-quarter, ahead of the hero looking back */
  const OPEN = (Pv: THREE.Vector3, Lv: THREE.Vector3, s: number) => { const u = ss(0, 3, s); rel(Pv, mix(5.2, 4.2, u), mix(-1.6, -1.2, u), mix(-11.5, -10, u)); rel(Lv, -0.6, 0.6, 6); };

  /** turn the look toward the hero when it nears the frame edge (soft knee, no snap). k: how far off-centre it may sit, 0..1 */
  function keepIn(halfV: number, k = 0.62) {
    d.subVectors(L, P); const dl = d.length(); d.divideScalar(dl); h.subVectors(hs, P); const hl = h.length(); h.divideScalar(hl);
    const th = Math.acos(clamp(d.dot(h), -1, 1)), heroA = Math.atan(4.5 / Math.max(hl, 1));
    const amax = Math.max(0.04, halfV * k - heroA * 0.8), a0 = amax * 0.6; if (th <= a0) return;
    const th2 = a0 + (amax - a0) * Math.tanh((th - a0) / (amax - a0));
    ax.crossVectors(h, d); if (ax.lengthSq() < 1e-10) return; ax.normalize(); qy.setFromAxisAngle(ax, th2); L.copy(P).addScaledVector(h.applyQuaternion(qy), dl);
  }

  /** hp: the hero; bank: its bank; warp: 0..1; wc: the city weight (widens the fov) */
  function aim(lt: number, hp: THREE.Vector3, bank: number, warp: number, wc: number) {
    const tt = lt >= WRAP ? lt - 30 : lt, sh = lt;
    shotName = SHOTS.find(([s0, s1]) => sh >= s0 && sh < s1)?.[2] ?? "wide";
    hs.copy(hp).add(smoothed(tt, a)).add(jinkFollow(tt, b));
    const fov = 58 + 38 * warp + 6 * wc, halfV = (fov / 2) * Math.PI / 180;
    let frame = 0.62, roll = bank * 0.4;
    if (lt >= WRAP || sh < 3) OPEN(P, L, lt >= WRAP ? 0 : sh);
    else if (sh < 6) { // side tracking
      const u = ss(3, 6, sh); rel(P, 10, 4.5, mix(-17, 8, u)); rel(L, 0, 0.6, mix(-5, 3, u)); roll = 0; } // from the right, nose to the right: the hero outruns the camera, so it crosses the frame nose-first, left to right. The shot opens already past the 3.2 s rock (it sits 6 m ahead of the hero's 3.2 s point), so the lens never meets it
    else if (sh < 9) { // over the hero's tail, back at the pursuers closing
      const u = ss(6, 9, sh); rel(P, mix(2.6, 1.8, u), 3.4, mix(-9.5, -8.5, u)); rel(L, -1.5, -0.6, 22); frame = 0.7; }
    else if (sh < 12.6) { // wide from above: the field, the hero and the pursuers small; then it drops behind the hero into the warp-in framing
      const u = ss(10.4, 12.6, sh), w = ss(9, 10.4, sh);
      rel(a, mix(-14, -18, w), 46, mix(2, 8, w)); rel(b, 0, -2, 12); // above, left of the pursuers (they fly on the right), looking down along the field
      P.lerpVectors(a, rel(d, 1.6, 1.9, 7.5), u); L.lerpVectors(b, toward(h, 60), u); frame = 0.75; }
    else if (sh < 14.6) { // behind the hero, the planet ahead, fov widening with the warp
      rel(P, 1.6, 1.9, 7.5); toward(L, 60); }
    else if (sh < 16.6) { // the hero against the planet's face: the camera slides across behind it, so the hero crosses the disc
      const u = ss(14.6, 16.6, sh); rel(P, mix(-6, 6, u), mix(-1.2, 1.2, u), 7); toward(L, 40); roll = bank * 0.2; }
    else if (sh < 18.6) { // low behind as it drops into the planet's sky; the look levels out to the street as the haze takes over
      const u = ss(16.9, 18.0, sh), c = ss(17.6, 18.6, sh); rel(P, 1.2, mix(-1.4, -0.4, u), mix(8, 10, c)); toward(a, 50); rel(b, 0, 0.6, -40); L.lerpVectors(a, b, u); }
    else if (sh < 21) { // chase cam: behind and above, the canyon ahead
      rel(P, -1.4, 2.0, 11); rel(L, 0, 0.6, -30); }
    else if (sh < 23.3) { // low at the street, ahead of the hero: it comes down the canyon at the lens and passes over it
      const u = (sh - 21) / 2.3; P.set(hs.x + 2.2, 1.0, hs.z + mix(-62, -3, u)); L.set(P.x, P.y + 8, P.z + 30); frame = 0.8; roll = 0; } // it reaches the lens and goes over the top at the cut
    else if (sh < 25.8) { // side tracking along the tower face, the hero crossing the frame
      const u = ss(23.3, 25.8, sh); rel(P, -4.2, 0.4, mix(7.5, 3.5, u)); rel(L, 0.6, 0.3, mix(-4, -1, u)); roll = 0; } // inside the canyon: three-quarter from behind-left, the tower face streaming past on the left
    else if (sh < 27.8) { // ahead of the hero looking back: the pursuers re-enter behind it as it banks
      const u = ss(25.8, 27.8, sh); rel(P, mix(3.5, 2.5, u), 2.4, mix(-11, -10, u)); rel(L, -0.5, -0.4, 20); frame = 0.7; }
    else { // wide on the city and the sun from behind and above, then one swing around the hero to the opening framing
      // the swing goes up and over the hero (the canyon is too narrow to go round it), quintic so it never jerks; the look turns through the left, past the hero
      const u = ss(27.8, WRAP, sh), w = 1 - u; OPEN(a, b, 0);
      P.set(hs.x + w * w * -1.5 + 2 * w * u * 4 + u * u * (a.x - hs.x), hs.y + w * w * 9 + 2 * w * u * 9 + u * u * (a.y - hs.y), hs.z + w * w * 18 + 2 * w * u * -2 + u * u * (a.z - hs.z));
      d.subVectors(b, a).normalize(); const yaw = mix(-Math.PI, Math.atan2(d.x, d.z), u), pitch = mix(-0.12, Math.asin(d.y), u);
      L.set(P.x + Math.sin(yaw) * Math.cos(pitch) * 20, P.y + Math.sin(pitch) * 20, P.z + Math.cos(yaw) * Math.cos(pitch) * 20); frame = 0.9; }
    const city = lt < WRAP ? ss(17.3, 18.3, lt) : 0;
    if (city > 0) { // in the city: never under the street, never inside the tower rows (their inner faces are at least 4.5 m off the canyon's centre line, pathX / 2). Soft limits, faded in, so they never jerk
      const fy = 1.0 + 0.4 * Math.log1p(Math.exp((P.y - 1.0) / 0.4)), cx = 0.5 * pathX(tt - (P.z - hs.z) / 50), dx = (cx + 3.4 * Math.tanh((P.x - cx) / 3.4) - P.x) * city, dy = (fy - P.y) * city;
      P.x += dx; L.x += dx; P.y += dy; L.y += dy; }
    keepIn(halfV, frame);
    camera.position.copy(P); camera.up.set(0, 1, 0); camera.lookAt(L);
    // shake at speed: rotation only (a position shake would show as camera jerk), stronger in the warp
    const sp = clamp(warp + 0.25 * wc + 0.2 * (1 - warp - wc));
    const yj = 0.0035 * sp * (Math.sin(lt * 37.1) + 0.6 * Math.sin(lt * 23.3 + 1.3)), pj = 0.003 * sp * (Math.sin(lt * 41.7 + 2.1) + 0.5 * Math.sin(lt * 19.9));
    camera.rotateY(yj); camera.rotateX(pj); camera.rotateZ(roll + 0.006 * sp * Math.sin(lt * 13.7));
    camera.fov = fov; camera.updateProjectionMatrix();
  }
  return { aim, shot: () => shotName };
}
