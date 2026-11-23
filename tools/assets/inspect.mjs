#!/usr/bin/env node
// How a model is coloured, so a scene can recolour it: its materials (name, colour, texture),
// and for a texture atlas (Quaternius models paint every part from one small swatch texture)
// the swatch colours the mesh actually uses, each with its share of the surface and where on the
// model it sits. Recolour with lib/recolor.ts: recolorAtlas for swatches, recolorMaterials by name.
//   node tools/assets/inspect.mjs model.glb [more.glb ...]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { PNG } from "pngjs";

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const hex = (r, g, b) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

for (const file of process.argv.slice(2)) {
  const doc = await io.read(file), root = doc.getRoot();
  console.log(file);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { const a = p.getAttribute("POSITION"); for (let i = 0; i < a.getCount(); i++) { const v = a.getElement(i, []); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } } }
  const where = (c) => { const f = c.map((v, k) => (v - lo[k]) / (hi[k] - lo[k] || 1)); const n = ["x", "y", "z"]; return f.map((v, k) => `${n[k]}${v < 0.33 ? "-" : v > 0.67 ? "+" : "0"}`).join(" "); };
  for (const mat of root.listMaterials()) {
    const tex = mat.getBaseColorTexture();
    const [r, g, b] = mat.getBaseColorFactor();
    console.log(`  material "${mat.getName()}" colour ${hex(r * 255, g * 255, b * 255)}${tex ? ` texture ${tex.getMimeType()} ${tex.getSize()?.join("x")}` : ""}`);
    if (!tex || tex.getMimeType() !== "image/png") continue;
    const png = PNG.sync.read(Buffer.from(tex.getImage()));
    const swatch = new Map();
    for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
      if (p.getMaterial() !== mat) continue;
      const pos = p.getAttribute("POSITION"), uv = p.getAttribute("TEXCOORD_0"), idx = p.getIndices();
      if (!uv) continue;
      const n = idx ? idx.getCount() : pos.getCount();
      for (let t = 0; t < n; t += 3) {
        const ids = [0, 1, 2].map((k) => (idx ? idx.getScalar(t + k) : t + k));
        const P = ids.map((i) => pos.getElement(i, [])), U = ids.map((i) => uv.getElement(i, []));
        const e1 = P[1].map((v, k) => v - P[0][k]), e2 = P[2].map((v, k) => v - P[0][k]);
        const area = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2;
        const u = (U[0][0] + U[1][0] + U[2][0]) / 3, v = (U[0][1] + U[1][1] + U[2][1]) / 3;
        const x = Math.min(png.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * png.width))), y = Math.min(png.height - 1, Math.max(0, Math.floor((v - Math.floor(v)) * png.height)));
        const o = (y * png.width + x) * 4, key = hex(png.data[o], png.data[o + 1], png.data[o + 2]);
        const c = P.reduce((s, q) => s.map((v, k) => v + q[k] / 3), [0, 0, 0]);
        const s = swatch.get(key) ?? { area: 0, c: [0, 0, 0] };
        s.area += area; s.c = s.c.map((v, k) => v + c[k] * area); swatch.set(key, s);
      }
    }
    const total = [...swatch.values()].reduce((a, s) => a + s.area, 0);
    for (const [k, s] of [...swatch].sort((a, b) => b[1].area - a[1].area)) {
      if (s.area / total < 0.005) continue;
      console.log(`    swatch ${k}  ${((s.area / total) * 100).toFixed(1).padStart(5)}% of surface  around ${where(s.c.map((v) => v / s.area))}`);
    }
  }
}
