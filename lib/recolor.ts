// Recolour library models to a scene's palette. Find a model's colours first with
// `node tools/assets/inspect.mjs model.glb`: it lists named materials, or for a texture atlas the
// swatch colours the mesh uses, each with its share of the surface.
import * as THREE from "three";

type Map = Record<string, THREE.ColorRepresentation>;

/** Replace swatch colours in every atlas texture under root: { "#476527": "#f2e6cc", ... }.
 * A texel within `tol` (0-255 per channel) of a key takes that key's new colour. Materials
 * are cloned, so other copies of the model keep their colours. */
export function recolorAtlas(root: THREE.Object3D, map: Map, tol = 24) {
  const from = Object.keys(map).map((k) => new THREE.Color(k));
  const to = Object.values(map).map((v) => new THREE.Color(v));
  const done = new WeakMap<THREE.Texture, THREE.Texture>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => {
      const mat = (m as THREE.MeshStandardMaterial).clone();
      const tex = mat.map;
      if (tex?.image) {
        let t = done.get(tex);
        if (!t) {
          const img = tex.image as CanvasImageSource & { width: number; height: number };
          const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
          const g = c.getContext("2d")!; g.drawImage(img, 0, 0);
          const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
          const f = from.map((c) => [c.r, c.g, c.b].map((v) => Math.round(THREE.MathUtils.clamp(v, 0, 1) ** (1 / 2.2) * 255)));
          const tt = to.map((c) => { const s = c.clone().convertLinearToSRGB(); return [s.r, s.g, s.b].map((v) => Math.round(v * 255)); });
          for (let i = 0; i < px.length; i += 4) for (let k = 0; k < f.length; k++) {
            if (Math.abs(px[i] - f[k][0]) <= tol && Math.abs(px[i + 1] - f[k][1]) <= tol && Math.abs(px[i + 2] - f[k][2]) <= tol) { px[i] = tt[k][0]; px[i + 1] = tt[k][1]; px[i + 2] = tt[k][2]; break; }
          }
          g.putImageData(d, 0, 0);
          t = new THREE.CanvasTexture(c);
          t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.magFilter = tex.magFilter; t.minFilter = tex.minFilter;
          done.set(tex, t);
        }
        mat.map = t;
      }
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? mats : mats[0];
  });
}

/** Set colours by material name: { window: "#ffd27a", roof: "#3a2a24" }. Unnamed ones keep theirs. */
export function recolorMaterials(root: THREE.Object3D, map: Map) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => {
      const c = map[m.name]; if (c === undefined) return m;
      const mat = (m as THREE.MeshStandardMaterial).clone(); mat.color.set(c); return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? mats : mats[0];
  });
}
