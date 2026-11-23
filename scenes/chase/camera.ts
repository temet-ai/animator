// The camera: twelve shots with hard cuts between them, a few eased moves, the lean and shake, the
// fov, and the name of the shot it is in (for the probe).
import * as THREE from "three";
import { WRAP, clamp, mix, sm, pathX, zOf } from "./motion";

export const SHOTS: [number, number, string][] = [[0, 3, "open"], [3, 6, "side"], [6, 9, "lookback"], [9, 12.6, "overhead"], [12.6, 14.5, "warp-in"], [14.5, 16.5, "planet-pass"], [16.5, 18, "warp-out"], [18, 21, "city-chase"], [21, 24, "street"], [24, 26, "side-city"], [26, 28, "close"], [28, 30, "wide"]];

export const makeCamera = () => new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 4000);

/** the small tremor on the roll, stronger in the warp */
const shake = (lt: number, warp: number) => 0.012 * Math.sin(lt * 3.1) * (1 + warp * 3);

export function createRig(camera: THREE.PerspectiveCamera) {
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), cp = new THREE.Vector3();
  let shotName = "";
  /** one shot per 2 to 4 s (brief.md), hard cuts between them. hp: the hero; bank: its bank; warp: 0..1; wc: the city weight (widens the fov) */
  function aim(lt: number, hp: THREE.Vector3, bank: number, warp: number, wc: number) {
    const sh = lt >= WRAP ? 0 : lt; shotName = SHOTS.find(([a, b]) => sh >= a && sh < b)?.[2] ?? "end";
    const ez = (x: number) => sm(0, 1, x), Pc = tmp, Lc = tmp2;
    const rel = (v: THREE.Vector3, x: number, y: number, z: number) => v.set(hp.x + x, hp.y + y, hp.z + z);
    const OPEN = (P: THREE.Vector3, L: THREE.Vector3, s: number) => { const u = clamp(s / 3); rel(P, mix(4.5, 3.2, u), -1.0 + 0.4 * u, mix(-11, -9, u)); rel(L, 0, 0.4, 8); };
    if (sh < 3) OPEN(Pc, Lc, sh);
    else if (sh < 6) { rel(Pc, 15, 1.2, mix(-9, 9, ez((sh - 3) / 3))); Lc.copy(Pc).add(cp.set(-1, -0.03, 0)); }
    else if (sh < 9) { rel(Pc, 2.8, 1.8, -1.5); rel(Lc, -0.5, 0.3, 26); }
    else if (sh < 12.6) { const u = sm(10.9, 12.4, sh); rel(Pc, mix(14, 0.5, u), mix(28, 2.6, u), mix(10, 9, u)); rel(Lc, 0, mix(0, 0.6, u), mix(8, -26, u)); }
    else if (sh < 14.5) { rel(Pc, 0.5, 2.2, 6); rel(Lc, 0, 0.6, -26); }
    else if (sh < 16.5) { rel(Pc, -14, 1.5, mix(14, -14, ez((sh - 14.5) / 2))); rel(Lc, 10, 4, -60); }
    else if (sh < 18) { rel(Pc, 0, 1.3, 6.5); rel(Lc, 0, 0.4, -26); }
    else if (sh < 21) { rel(Pc, 0, 1.6, 10); rel(Lc, 0, 0.2, -26); }
    else if (sh < 24) { Pc.set(pathX(22.5) + 7, 2.2, zOf(22.5)); Lc.copy(hp); }
    else if (sh < 26) { rel(Pc, -6, 0.5, mix(-7, 7, ez((sh - 24) / 2))); Lc.copy(Pc).add(cp.set(1, 0, 0)); }
    else if (sh < 28) { rel(Pc, 3, 2, -4); rel(Lc, 0, 0.3, 24); }
    else { const u = sm(28.2, 29.75, sh); rel(Pc, 0, 105, 45); rel(Lc, 0, 40, -200); const P2 = new THREE.Vector3(), L2 = new THREE.Vector3(); OPEN(P2, L2, 0); Pc.lerp(P2, u); Lc.lerp(L2, u); }
    camera.position.copy(Pc);
    if (lt > 17 && lt < 29) camera.position.y = Math.max(camera.position.y, 1.2);
    camera.up.set(0, 1, 0); camera.lookAt(Lc); camera.rotateZ(bank * 0.5 + shake(lt, warp));
    camera.fov = 58 + 38 * warp + 6 * wc; camera.updateProjectionMatrix();
  }
  return { aim, shot: () => shotName };
}
