// Debris: small rock chips tumbling near the flight line through the asteroid field. They sit still in
// the world, so at 40 m/s they stream past the lens and give the speed its parallax (the big rocks
// keep 7 m off the path and read too slow). Clear of the camera's track. Pure function of t.
import * as THREE from "three";
import { CAMERA_TRACK, pathAt, tOfZ, zOf } from "./motion";

export function createDebris(scene: THREE.Scene, n = 360) {
  let s = 77; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const geo = new THREE.IcosahedronGeometry(1, 0), mat = new THREE.MeshBasicMaterial({ color: "#7a6a5a" }) // the scene has no three.js lights (world.ts cel shades): a flat warm grey chip;
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; scene.add(mesh);
  const chips: { p: THREE.Vector3; s: number; ax: THREE.Vector3; w: number }[] = [];
  const z0 = zOf(-0.5), z1 = zOf(12.9);
  while (chips.length < n) {
    const z = z0 + (z1 - z0) * r(), c = pathAt(tOfZ(z)), a = r() * 6.283, d = 3.5 + r() * 16;
    const p = new THREE.Vector3(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.8, z);
    if (CAMERA_TRACK.some((k) => Math.abs(k.z - p.z) < 3 && k.distanceTo(p) < 2.5)) continue;
    chips.push({ p, s: 0.08 + Math.pow(r(), 2) * 0.45, ax: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), w: (r() - 0.5) * 8 });
  }
  const d = new THREE.Object3D();
  return {
    update(tt: number) {
      mesh.visible = tt < 12.85; if (!mesh.visible) return;
      chips.forEach((c, i) => { d.position.copy(c.p); d.quaternion.setFromAxisAngle(c.ax, c.w * tt + i); d.scale.setScalar(c.s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
