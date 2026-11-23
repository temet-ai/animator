// A viewer used by `anim models`: draws one model (query `file`, a path under assets/) from a
// three-quarter view, sized to fit, on a neutral ground with a 1 m grid, so models can be compared.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { SceneModule } from "../../../lib/contract";

const scene: SceneModule = {
  LOOP: 1,
  async load(base) {
    const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
    return l.loadAsync(base + new URLSearchParams(location.search).get("file"));
  },
  create(canvas, { assets }) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true });
    const s = new THREE.Scene(); s.background = new THREE.Color("#2a2622");
    s.add(new THREE.HemisphereLight("#fff4e8", "#3a3430", 1.4));
    const d = new THREE.DirectionalLight("#ffffff", 2.2); d.position.set(4, 8, 6); s.add(d);
    const m = (assets as { scene: THREE.Object3D }).scene; s.add(m);
    const b = new THREE.Box3().setFromObject(m), size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const grid = new THREE.GridHelper(Math.ceil(Math.max(size.x, size.z) * 1.6), Math.ceil(Math.max(size.x, size.z) * 1.6), "#5a5048", "#40382f");
    grid.position.y = b.min.y; s.add(grid);
    // axes from the model's centre: +x red, +y green, +z blue, each with a ball at its tip
    const L = Math.max(size.x, size.y, size.z) * 0.75;
    for (const [d, col] of [[[1, 0, 0], "#ff3030"], [[0, 1, 0], "#30d030"], [[0, 0, 1], "#3070ff"]] as const) {
      const end = new THREE.Vector3(...d).multiplyScalar(L).add(c);
      s.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([c, end]), new THREE.LineBasicMaterial({ color: col, depthTest: false })));
      const ball = new THREE.Mesh(new THREE.SphereGeometry(L * 0.05), new THREE.MeshBasicMaterial({ color: col, depthTest: false })); ball.position.copy(end); ball.renderOrder = 9; s.add(ball);
    }
    const top = new URLSearchParams(location.search).has("top");
    const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 1000);
    const rad = size.length() / 2;
    return {
      render(t) { if (top) { cam.position.set(c.x, c.y + rad * 3.2, c.z + 0.001); cam.up.set(0, 0, -1); cam.lookAt(c); r.render(s, cam); return; } const a = 0.8 + t * Math.PI * 2; cam.position.set(c.x + Math.sin(a) * rad * 2.6, c.y + rad * 1.1, c.z + Math.cos(a) * rad * 2.6); cam.lookAt(c); r.render(s, cam); },
      resize(w, h) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
      dispose() { r.dispose(); },
      stats: () => ({ size: size.toArray().map((v) => +v.toFixed(2)) }),
    };
  },
};
export default scene;
