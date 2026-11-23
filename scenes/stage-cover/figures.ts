// Turned shapes for the stage: a profile of radius against height, listed bottom to top, turned
// on a lathe with its colours painted on as bands of vertex colour. The tier and drum walls use it.
import * as THREE from "three";

export type P = [r: number, y: number, c: THREE.Color];

/** Turn a profile, listed bottom to top, into a solid with its colours painted on. */
export function lathe(
  pts: P[],
  segments: number,
  sx = 1,
  sz = 1,
): THREE.BufferGeometry {
  // a colour change is a pair of points a hair apart, so the band edge stays crisp
  const geo = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0005), y)),
    segments,
  );
  const n = pts.length;
  const count = geo.attributes.position.count;
  const col = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    const c = pts[k % n][2];
    col[k * 3] = c.r;
    col[k * 3 + 1] = c.g;
    col[k * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.scale(sx, 1, sz);
  return geo;
}
