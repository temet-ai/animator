// Load a library model the right way round. Every pack keeps an orient.json saying which local axis
// each model's nose and top point along (checked by eye). loadModel wraps the model so the nose is
// -z and the top +y, which is what Object3D.lookAt expects for a craft that flies where it looks.
// It records the nose on the wrapper's userData, so lib/probes.ts measures the real nose.
import * as THREE from "three";

const AX: Record<string, THREE.Vector3> = { "+x": new THREE.Vector3(1, 0, 0), "-x": new THREE.Vector3(-1, 0, 0), "+y": new THREE.Vector3(0, 1, 0), "-y": new THREE.Vector3(0, -1, 0), "+z": new THREE.Vector3(0, 0, 1), "-z": new THREE.Vector3(0, 0, -1) };

export interface Orient { nose: string; up: string }

/** Wrap `model` so its nose points -z and its top +y. Throws when the orientation is unknown:
 * add the model to its pack's orient.json after looking at it with `anim models <glb> --top`. */
export function orient(model: THREE.Object3D, o: Orient | undefined, name = "model"): THREE.Group {
  if (!o) throw new Error(`${name}: no orientation recorded; look at it with \`anim models <glb> --top\` and add it to the pack's orient.json`);
  const nose = AX[o.nose], up = AX[o.up];
  // the rotation that takes nose to -z and up to +y
  const from = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, nose.clone().negate()), up, nose.clone().negate());
  model.quaternion.setFromRotationMatrix(from.invert());
  const g = new THREE.Group(); g.add(model);
  g.userData.nose = [0, 0, -1];
  g.name = name;
  return g;
}
