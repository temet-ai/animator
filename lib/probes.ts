// Probes every scene should answer, so `anim physics`, `anim timing` and `anim closeups` can
// measure it. Call these from the scene's probe(name):
//   probe: (n) => n === "actors" ? actors(camera, [["hero", "hero", ship, 3], ...])
//              : n === "camera" ? cameraInfo(camera, shotName) : undefined
import * as THREE from "three";

export type Kind = "hero" | "opponent" | "prop";
export interface ActorInfo {
  name: string; kind: Kind;
  /** world position (m), and rotation as a quaternion [x, y, z, w] */
  pos: number[]; quat: number[];
  /** a bounding radius (m): two actors closer than the sum of their radii touch */
  radius: number;
  /** where it is on screen, 0..1 from the top left, or null when behind the camera */
  rect: number[] | null;
}

const v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();

/** [name, kind, object, radius] for each actor worth measuring: the hero, every opponent, and
 * any prop the camera passes close to. */
export function actors(camera: THREE.Camera, list: [string, Kind, THREE.Object3D, number][]): ActorInfo[] {
  camera.updateMatrixWorld();
  return list.map(([name, kind, o, radius]) => {
    o.updateMatrixWorld();
    o.matrixWorld.decompose(v, q, s);
    const pos = v.toArray(), quat = q.toArray();
    let rect: number[] | null = null;
    const box = new THREE.Box3().setFromObject(o);
    const pts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera));
    if (pts.some((p) => p.z < 1)) {
      const xs = pts.map((p) => (p.x + 1) / 2), ys = pts.map((p) => (1 - p.y) / 2);
      rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((n) => +n.toFixed(4));
    }
    return { name, kind, pos: pos.map((n) => +n.toFixed(4)), quat: quat.map((n) => +n.toFixed(5)), radius, rect };
  });
}

/** The camera, and the name of the shot it is in (from the scene's shot list), for cut checks. */
export function cameraInfo(camera: THREE.PerspectiveCamera, shot = "") {
  camera.updateMatrixWorld();
  camera.matrixWorld.decompose(v, q, s);
  return { pos: v.toArray().map((n) => +n.toFixed(4)), quat: q.toArray().map((n) => +n.toFixed(5)), fov: camera.fov, shot };
}
