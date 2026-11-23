// The world: models and their recolouring, materials, sky, stars, sun, asteroids, planet, city,
// lights, the section looks and the post-processing. Everything random is seeded at create.
// The look is 90s cel animation: every model is drawn with one cel shader (two hard light bands, a
// hard rim in the section's rim colour, fog), with an ink outline from an inverted hull.
import * as THREE from "three";
import { PLANET_DIR } from "./camera";
import {
  BloomEffect, EffectComposer, EffectPass, RenderPass, VignetteEffect, NoiseEffect, BlendFunction,
  SMAAEffect, SMAAPreset,
} from "postprocessing";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { recolorAtlas, recolorMaterials } from "../../lib/recolor";
import { orient, type Orient } from "../../lib/models";
import SPACE_ORIENT from "../../library/ultimate-space-kit/orient.json";
import { NEAR_MISSES, WRAP, clamp, clearOfFlight, mix, nearMissAt, pathAt, sm, tOfZ, zOf } from "./motion";

const FLASH = [[12.7, 12.8, 12.95], [17.9, 18.0, 18.12], [29.65, 29.75, 29.85]]; // rise, peak, fall: each at most 0.3 s (the seam's is 0.2 s); the world wraps under the peak of the last one
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const col = (h: string) => new THREE.Color(h);
const hdr = (h: string, k: number) => new THREE.Color(h).multiplyScalar(k); // over 1: the bloom picks it up

// ---- palette: blue against amber/cream and light against dark, never red against green --------
// sh is the cel shadow tone (a multiplier): warm, so the cream hull goes tan in shadow, never lavender
const PAL = {
  A: { top: col("#040405"), mid: col("#08090b"), bot: col("#0e0e11"), fog: col("#0b0b0e"), dens: 0.0042, key: col("#ffc27a"), keyI: 1, rim: col("#5b9bff"), rimI: 1.35, sh: col("#a8988a") },
  B: { top: col("#000000"), mid: col("#7fa8f0"), bot: col("#a9c8ff"), fog: col("#7fa8f0"), dens: 0.0016, key: col("#ffffff"), keyI: 1, rim: col("#ffb347"), rimI: 1.2, sh: col("#b4b0b4") },
  C: { top: col("#2b1a1c"), mid: col("#e0781f"), bot: col("#ffd98a"), fog: col("#e89a46"), dens: 0.0058, key: col("#ffb35a"), keyI: 1, rim: col("#4f8fff"), rimI: 1.4, sh: col("#b08a78") },
};
export function weights(t: number) {
  const b = sm(12.6, 13.6, t) * (1 - sm(17.4, 18.4, t));
  const c = sm(17.4, 18.4, t) * (1 - sm(29.6, 29.76, t));
  return { a: clamp(1 - b - c), b, c };
}

// ---- library models (CC0: Quaternius Ultimate Space Kit, Kenney City Kit; see assets/LICENSE.md) --
const SHIP_FILES = { hero: "spaceship-VSxUAFhzbA.glb", pursuer: "spaceship-Jqfed124pQ.glb" };
const ROCK_FILES = ["rock-large-d2VWOdthtR.glb", "rock-34W5ymEePk.glb", "rock-R2UjZAX3By.glb", "rock-HtpdTh3Ld6.glb", "rock-b7gRkv0cEa.glb", "rock-large-54jZKTAt5p.glb", "rock-large-li0YBlBEMz.glb"];
const PLANET_FILE = "planet-hKZtOOMadH.glb"; // one wide flat ring (anim models: the others have thin crossing rings or none)
const TOWER_FILES = ["skyscraper-BwEXdOoUSO.glb", "skyscraper-JTsKOSB23Y.glb", "skyscraper-PsPe0MzK0E.glb", "skyscraper-XST1j6kYsL.glb", "skyscraper-jIRx0AhYOR.glb", "skyscraper-obYD8hWLTZ.glb",
  "large-building-1bt4yYKmuK.glb", "large-building-3IhrYZp6tP.glb", "large-building-JgGLJH2iXj.glb", "large-building-yKo7F36Qk2.glb"];
// atlas swatches from tools/assets/inspect.mjs, parts from anim models
const HERO_PAINT = { "#476527": "#f4ead2", "#bf6e22": "#efe0c0", "#222222": "#7fb4ff", "#5a5a5a": "#4f8fff" }; // wings and side panels cream, frame and fins a deeper cream (blue there made the whole ship read blue), cockpit well blue, barrels blue trim
const PURSUER_PAINT = { "#b4609b": "#2a2624", "#3f3f3f": "#3a3430", "#814070": "#ffb347", "#232323": "#ffb347", "#747474": "#ffd27a" }; // charcoal hull, amber trim, amber canopy, amber vents
const TOWER_PAINT = { _defaultMat: "#ffffff", border: "#2e2420", trim: "#4f8fff", door: "#1a1412", window: "#3a4558", roof: "#4a3428" }; // walls are tinted per tower
const WALLS = ["#b07a52", "#8a5a3c", "#c49a6a", "#7a4a36", "#d2b088", "#9c6a48"].map(col);
export type Assets = { ships: Record<keyof typeof SHIP_FILES, THREE.Object3D>; rocks: THREE.Object3D[]; planet: THREE.Object3D; towers: THREE.Object3D[] };
export async function load(base: string): Promise<Assets> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const get = async (f: string) => (await loader.loadAsync(base + f)).scene;
  const [hero, pursuer, planet, ...rest] = await Promise.all([get(SHIP_FILES.hero), get(SHIP_FILES.pursuer), get(PLANET_FILE), ...ROCK_FILES.map(get), ...TOWER_FILES.map(get)]);
  return { ships: { hero, pursuer }, planet, rocks: rest.slice(0, ROCK_FILES.length), towers: rest.slice(ROCK_FILES.length) };
}
/** every mesh of a model in the model's own space, as non-indexed position+normal geometry, with the material it used */
function parts(root: THREE.Object3D, keepUv = false) {
  root.updateMatrixWorld(true);
  const out: { g: THREE.BufferGeometry; m: THREE.Material }[] = [];
  root.traverse((o) => {
    const me = o as THREE.Mesh; if (!me.isMesh) return;
    let g = me.geometry.clone(); g.applyMatrix4(me.matrixWorld); if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && !(keepUv && k === "uv")) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    out.push({ g, m: Array.isArray(me.material) ? me.material[0] : me.material });
  });
  return out;
}
/** the ink outline needs normals averaged over every face at a corner, or the hull cracks at hard edges */
function smoothNormals(g: THREE.BufferGeometry) {
  const pos = g.attributes.position, nor = g.attributes.normal, acc = new Map<string, THREE.Vector3>(), key = (i: number) => pos.getX(i).toFixed(3) + "," + pos.getY(i).toFixed(3) + "," + pos.getZ(i).toFixed(3);
  for (let i = 0; i < pos.count; i++) { const k = key(i); const a = acc.get(k) ?? new THREE.Vector3(); a.x += nor.getX(i); a.y += nor.getY(i); a.z += nor.getZ(i); acc.set(k, a); }
  const sn = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const a = acc.get(key(i))!.clone().normalize(); sn[i * 3] = a.x; sn[i * 3 + 1] = a.y; sn[i * 3 + 2] = a.z; }
  g.setAttribute("sn", new THREE.BufferAttribute(sn, 3)); return g;
}
/** a rock: all its meshes in one geometry, centred, scaled to a bounding radius of 1 */
function rockGeometry(root: THREE.Object3D) {
  const g = mergeGeometries(parts(root).map((p) => p.g))!; g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z); g.computeBoundingSphere(); g.scale(1 / g.boundingSphere!.radius, 1 / g.boundingSphere!.radius, 1 / g.boundingSphere!.radius); return smoothNormals(g);
}

// ---- the cel shader ------------------------------------------------------------------------------
const CEL_V = /* glsl */ `
varying vec3 vN; varying vec3 vW; varying vec3 vCol; varying vec3 vObj; varying vec2 vUv; varying float vSeed;
void main() {
  vec4 p = vec4(position, 1.0); vec3 n = normal; vCol = vec3(1.0); vSeed = 0.0;
#ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
#endif
#ifdef USE_INSTANCING_COLOR
  vCol = instanceColor;
#endif
  vec4 w = modelMatrix * p; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); vObj = position; vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CEL_F = /* glsl */ `
uniform vec3 keyDir, keyCol, rimDir, rimCol, rimTint, shade, fogCol, base, axis;
uniform float rimI, rimMix, fogDens, fogOn, haze, rS, rIn, rOut, emit;
uniform sampler2D cmap;
varying vec3 vN; varying vec3 vW; varying vec3 vCol; varying vec3 vObj; varying vec2 vUv; varying float vSeed;
float st(float x, float e) { float w = max(fwidth(x), 1e-3); return smoothstep(e - w, e + w, x); }
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 s2l(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  vec3 alb = base * vCol;
#ifdef USE_CMAP
  alb *= texture2D(cmap, vUv).rgb;
#endif
#ifdef PLANET
  float r = length(vObj);
  if (r < rS * 1.03) {
    float y = dot(vObj, axis) / rS; vec3 side = normalize(vObj - axis * dot(vObj, axis)); float a = atan(side.z, side.x);
    float b = y * 3.6 + 0.16 * sin(y * 17.0 + a * 2.0) + 0.05 * sin(a * 5.0 + y * 29.0), k = fract(b);
    alb = k < 0.22 ? s2l(vec3(1.0, 0.95, 0.81)) : k < 0.46 ? s2l(vec3(0.88, 0.57, 0.18)) : k < 0.53 ? s2l(vec3(0.18, 0.42, 0.85)) : k < 0.8 ? s2l(vec3(0.95, 0.76, 0.48)) : s2l(vec3(0.79, 0.45, 0.16));
  } else {
    float q = clamp((r - rIn) / max(rOut - rIn, 1e-3), 0.0, 1.0), bb = fract(q * 3.0);
    alb = mix(s2l(vec3(1.0, 0.92, 0.76)), s2l(vec3(0.91, 0.66, 0.36)), step(0.55, bb)) * (abs(q - 0.64) < 0.035 ? 0.35 : 1.0);
  }
#endif
  vec3 N = normalize(vN); N = gl_FrontFacing ? N : -N;
  vec3 V = normalize(cameraPosition - vW);
  float d = dot(N, keyDir), l = st(d, 0.0) * 0.72 + st(d, 0.55) * 0.28;
  vec3 c = alb * mix(shade, mix(vec3(1.0), keyCol, 0.22), l);
  float fr = 1.0 - max(dot(N, V), 0.0), rim = st(fr, 0.7) * clamp(dot(N, rimDir) * 0.7 + 0.5, 0.0, 1.0);
  c = mix(c, mix(rimCol, rimTint, rimMix) * 1.3, clamp(rim * rimI * 0.5, 0.0, 0.85)); // a hard edge of the rim colour, not a wash: added to cream, blue made lavender
  c += alb * emit;
#ifdef WINDOW
  vec2 cell = floor(vec2((vObj.x + vObj.z) * 4.0, vW.y / 3.3)); // a floor of one building, a quarter of its width: whole runs of panes, not speckle
  float lit = step(0.87, h21(cell + vSeed * 97.0));
  c = mix(c, s2l(vec3(1.0, 0.8, 0.5)) * 2.4, lit);
#endif
  float dist = length(cameraPosition - vW), f = fogOn * (1.0 - exp(-pow(fogDens * dist, 2.0)));
  c = mix(c, fogCol, f); c = mix(c, fogCol, haze);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const INK_V = /* glsl */ `
attribute vec3 sn; uniform vec2 res; uniform float width, near; varying vec3 vW;
void main() {
  vec4 p = vec4(position, 1.0); vec3 n = sn;
#ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
#endif
  vec4 w = modelMatrix * p; vW = w.xyz; vec4 c = projectionMatrix * viewMatrix * w;
  vec3 nv = mat3(viewMatrix) * normalize(mat3(modelMatrix) * n);
  vec2 d = (projectionMatrix * vec4(nv, 0.0)).xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0);
  float px = width * res.y / 1080.0 * clamp(near / max(c.w, 1e-3), 0.35, 1.0);
  c.xy += d * px * 2.0 / res * c.w; gl_Position = c;
}`;
const INK_F = /* glsl */ `
uniform vec3 ink, fogCol; uniform float fogDens, fogOn, haze; varying vec3 vW;
void main() {
  float dist = length(cameraPosition - vW), f = fogOn * (1.0 - exp(-pow(fogDens * dist, 2.0)));
  gl_FragColor = vec4(mix(mix(ink, fogCol, f), fogCol, haze), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

type Shared = { [k: string]: THREE.IUniform };
type Reg = <T extends { dispose(): void }>(o: T) => T;
/** cel and ink materials sharing the section's light uniforms */
function materials(reg: Reg) {
  const U: Shared = {
    keyDir: { value: new THREE.Vector3(-30, 40, 20).normalize() }, keyCol: { value: new THREE.Color() },
    rimDir: { value: new THREE.Vector3(40, 10, -30).normalize() }, rimCol: { value: new THREE.Color() }, rimI: { value: 1 },
    shade: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() }, fogDens: { value: 0.004 },
  };
  const res = { value: new THREE.Vector2(1280, 720) };
  function cel(o: { map?: THREE.Texture | null; color?: THREE.ColorRepresentation; kind?: "window" | "planet"; fog?: boolean; haze?: THREE.IUniform; rimTint?: string; emit?: number }) {
    const defines: Record<string, string> = {}; if (o.map) defines.USE_CMAP = ""; if (o.kind === "window") defines.WINDOW = ""; if (o.kind === "planet") defines.PLANET = "";
    return reg(new THREE.ShaderMaterial({
      defines, side: THREE.DoubleSide, vertexShader: CEL_V, fragmentShader: CEL_F,
      uniforms: { ...U, base: { value: new THREE.Color(o.color ?? "#ffffff") }, cmap: { value: o.map ?? null }, fogOn: { value: o.fog === false ? 0 : 1 }, haze: o.haze ?? { value: 0 },
        rimTint: { value: new THREE.Color(o.rimTint ?? "#ffffff") }, rimMix: { value: o.rimTint ? 1 : 0 }, emit: { value: o.emit ?? 0 },
        rS: { value: 1 }, rIn: { value: 1 }, rOut: { value: 2 }, axis: { value: new THREE.Vector3(0, 1, 0) } },
    }));
  }
  function ink(width: number, o: { near?: number; fog?: boolean; haze?: THREE.IUniform; color?: string } = {}) {
    return reg(new THREE.ShaderMaterial({
      side: THREE.BackSide, vertexShader: INK_V, fragmentShader: INK_F,
      uniforms: { fogCol: U.fogCol, fogDens: U.fogDens, res, width: { value: width }, near: { value: o.near ?? 60 }, ink: { value: new THREE.Color(o.color ?? "#160d08") }, fogOn: { value: o.fog === false ? 0 : 1 }, haze: o.haze ?? { value: 0 } },
    }));
  }
  return { U, res, cel, ink };
}
type Mats = ReturnType<typeof materials>;

/** a ship from a library model: repainted with recolorAtlas, nose to -z by orient(), length `length` across its
 *  largest side, cel shaded with an ink outline, and a code engine light at the tail that glows */
function shipFrom(src: THREE.Object3D, file: string, paint: Record<string, string>, length: number, glow: { core: string; jet: string }, M: Mats, reg: Reg, rimTint?: string) {
  const root = src.clone(true); recolorAtlas(root, paint);
  const o = orient(root, (SPACE_ORIENT as Record<string, Orient>)[file], file);
  const ps = parts(o, true);
  const box = new THREE.Box3(); ps.forEach((p) => { p.g.computeBoundingBox(); box.union(p.g.boundingBox!); });
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), k = length / Math.max(size.x, size.z);
  const T = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  const g = new THREE.Group(); let tris = 0, rear = 0;
  for (const p of ps) {
    p.g.applyMatrix4(T); smoothNormals(p.g); p.g.computeBoundingBox(); rear = Math.max(rear, p.g.boundingBox!.max.z); tris += p.g.attributes.position.count / 3; reg(p.g);
    const map = (p.m as THREE.MeshStandardMaterial).map ?? null; if (map) { map.anisotropy = 4; reg(map); }
    g.add(new THREE.Mesh(p.g, M.cel({ map, rimTint })), new THREE.Mesh(p.g, M.ink(2.4)));
  }
  // the engine light is code: a short cone stretching back from the tail, and a soft glow on it.
  // The cone's base sits at its own origin, so stretching it (motion.ts scales the jet) keeps it on the hull.
  const u = length / 8;
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false } as const;
  const jet = new THREE.Mesh(reg(new THREE.ConeGeometry(0.32 * u, 2.2 * u, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.1 * u)), reg(new THREE.MeshBasicMaterial({ color: hdr(glow.jet, 1.6), ...additive, side: THREE.DoubleSide })));
  jet.name = "jet"; jet.position.z = rear - 0.15 * u; g.add(jet);
  const core = new THREE.Sprite(reg(new THREE.SpriteMaterial({ map: reg(glowTex()), color: hdr(glow.core, 2.6), ...additive })));
  core.position.set(0, 0, rear + 0.05 * u); core.scale.setScalar(1.5 * u); core.name = "core"; g.add(core);
  g.userData.nose = o.userData.nose; g.userData.triangles = tris; g.userData.size = size.clone().multiplyScalar(k).toArray().map((v) => +v.toFixed(2));
  return g;
}
function glowTex() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!;
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** the planet model as one geometry, centred, with the sphere and the ring measured so the shader can paint bands on each:
 *  the ring plane comes from the outermost vertices, the sphere radius from the tallest vertex off that plane */
function planetFrom(root: THREE.Object3D, ringR: number) {
  const g = mergeGeometries(parts(root).map((p) => p.g))!; g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z);
  const pos = g.attributes.position, v = new THREE.Vector3(); let rMax = 0;
  for (let i = 0; i < pos.count; i++) rMax = Math.max(rMax, v.fromBufferAttribute(pos, i).length());
  const outer: THREE.Vector3[] = []; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.length() > rMax * 0.95) outer.push(v.clone()); }
  const axis = new THREE.Vector3(), cr = new THREE.Vector3();
  for (const p of outer) for (const q of outer) { cr.crossVectors(p, q); if (cr.length() < 0.3 * rMax * rMax) continue; if (axis.lengthSq() && cr.dot(axis) < 0) cr.negate(); axis.add(cr); }
  if (!axis.lengthSq()) axis.set(0, 1, 0); axis.normalize();
  let rS = 0; for (let i = 0; i < pos.count; i++) rS = Math.max(rS, Math.abs(v.fromBufferAttribute(pos, i).dot(axis)));
  let thick = 0; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.length() > rS * 1.08) thick = Math.max(thick, Math.abs(v.dot(axis))); }
  let rIn = rMax; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const r = v.length(); if (r > rS * 1.03 && Math.abs(v.dot(axis)) <= thick * 1.01 + 1e-4) rIn = Math.min(rIn, r); }
  const k = ringR / rMax; g.scale(k, k, k); smoothNormals(g);
  return { g, axis, rS: rS * k, rIn: rIn * k, rOut: rMax * k };
}
/** each tower model's parts, base on the ground, centred, footprint 1 across its wider side, colours from recolorMaterials */
function towerKinds(roots: THREE.Object3D[]) {
  return roots.map((src) => {
    const r = src.clone(true); recolorMaterials(r, TOWER_PAINT); const ps = parts(r);
    const box = new THREE.Box3(); ps.forEach((p) => { p.g.computeBoundingBox(); box.union(p.g.boundingBox!); });
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), k = 1 / Math.max(s.x, s.z);
    const T = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z));
    return { h: s.y * k, parts: ps.map((p) => ({ g: smoothNormals(p.g.applyMatrix4(T)), name: p.m.name, color: (p.m as THREE.MeshStandardMaterial).color?.clone() ?? new THREE.Color("#888888") })) };
  });
}
function bandTex(kind: "sun" | "street") {
  const c = document.createElement("canvas"); const x = c.getContext("2d")!;
  if (kind === "sun") {
    c.width = c.height = 256; x.clearRect(0, 0, 256, 256);
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#fff1cf"); gr.addColorStop(1, "#ffb347");
    x.fillStyle = gr; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill();
    x.globalCompositeOperation = "destination-out"; for (let i = 0; i < 8; i++) x.fillRect(0, 130 + i * 16, 256, 2 + i * 1.6);
  } else {
    // a paved street, one 12 m tile: dark warm paving, faint joints, a cream lane dash, an amber lamp at the kerb
    c.width = c.height = 256; x.fillStyle = "#2a1d17"; x.fillRect(0, 0, 256, 256);
    x.fillStyle = "#33241c"; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 2, 256); for (let j = 0; j < 4; j++) x.fillRect(0, j * 64, 256, 2);
    x.fillStyle = "#cdb894"; x.fillRect(126, 20, 5, 90); x.fillRect(126, 148, 5, 90);
    x.fillStyle = "#ffb347"; x.fillRect(4, 124, 6, 8);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (kind === "street") { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return t;
}

export type World = ReturnType<typeof createWorld>;
export function createWorld(canvas: HTMLCanvasElement, opts: { small: boolean }, assets: Assets, camera: THREE.PerspectiveCamera) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: true, powerPreference: opts.small ? "low-power" : "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2("#0b0d13", 0.004);
  scene.add(camera);
  const disposables: { dispose(): void }[] = [];
  const reg: Reg = (o) => (disposables.push(o), o);
  const M = materials(reg), U = M.U;

  // sky dome, stars, sun disc: all ride with the camera
  const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(reg(new THREE.SphereGeometry(1800, 24, 16)), reg(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform vec3 top,mid,bot; varying vec3 d; void main(){ float h=d.y; vec3 c=mix(bot,mid,smoothstep(0.,.35,h)); c=mix(c,top,smoothstep(.25,.9,h)); gl_FragColor=vec4(c,1.); }",
  })));
  sky.renderOrder = -10; scene.add(sky);
  const sr = rng(11), sp = new Float32Array(900 * 3), sc = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { const u = sr() * 2 - 1, a = sr() * 6.283, r = Math.sqrt(1 - u * u), k = sr() < 0.2 ? col("#6aa8ff") : sr() < 0.4 ? col("#ffb347") : col("#fff1cf");
    sp.set([r * Math.cos(a) * 1700, Math.abs(u) * 1700, r * Math.sin(a) * 1700], i * 3); sc.set([k.r, k.g, k.b], i * 3); }
  const sgeo = reg(new THREE.BufferGeometry()); sgeo.setAttribute("position", new THREE.BufferAttribute(sp, 3)); sgeo.setAttribute("color", new THREE.BufferAttribute(sc, 3));
  const starMat = reg(new THREE.PointsMaterial({ size: 2.6, vertexColors: true, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
  const stars = new THREE.Points(sgeo, starMat); stars.renderOrder = -9; scene.add(stars);
  const sunTex = reg(bandTex("sun"));
  const sun = new THREE.Mesh(reg(new THREE.PlaneGeometry(520, 520)), reg(new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false })));
  sun.renderOrder = -8; scene.add(sun);

  // ---- asteroids: the library rocks, instanced, cel shaded with an ink line, none inside 7 m of the path
  const ar = rng(5);
  const rockGeo = assets.rocks.map((r) => reg(rockGeometry(r))), NR = rockGeo.length;
  const rockMat = M.cel({}), rockInk = M.ink(2.0);
  type Rock = { p: THREE.Vector3; s: number; ax: THREE.Vector3; w: number; ph: number; shape: number };
  const rocks: Rock[] = [];
  const zA0 = 25, zA1 = zOf(13.3) - 60;
  for (const [tt, sgn] of NEAR_MISSES) { rocks.push({ p: nearMissAt(tt, sgn), s: 2.4, ax: new THREE.Vector3(0.3, 1, 0.2).normalize(), w: 0.5, ph: 1, shape: 1 }); }
  while (rocks.length < 260) {
    const z = zA0 + (zA1 - zA0) * ar(), c = pathAt(tOfZ(z)), a = ar() * 6.283, d = 7 + Math.pow(ar(), 0.7) * 70;
    const p = new THREE.Vector3(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.7, z), s = 0.6 + Math.pow(ar(), 3) * 7;
    if (Math.hypot(p.x - c.x, p.y - c.y) < 7 + s || !clearOfFlight(p, s)) continue; // clear of every ship's line and the camera (motion.ts)
    rocks.push({ p, s, ax: new THREE.Vector3(ar() - 0.5, ar() - 0.5, ar() - 0.5).normalize(), w: (ar() - 0.5) * 1.2, ph: ar() * 6, shape: Math.floor(ar() * NR) });
  }
  const rockCols = ["#9a8470", "#a8825a", "#857a6e", "#b8905c", "#a39280"].map(col); // warm grey, brown, ochre: lighter than the charcoal pursuers
  const asteroidGroup = new THREE.Group(); scene.add(asteroidGroup);
  const rockMesh = rockGeo.map((_, k) => {
    const n = rocks.filter((r) => r.shape === k).length; const m = new THREE.InstancedMesh(rockGeo[k], rockMat, n); m.frustumCulled = false;
    let j = 0; rocks.forEach((r) => { if (r.shape === k) m.setColorAt(j++, rockCols[Math.floor(ar() * rockCols.length)]); });
    const line = new THREE.InstancedMesh(rockGeo[k], rockInk, n); line.instanceMatrix = m.instanceMatrix; line.frustumCulled = false;
    asteroidGroup.add(m, line); return m;
  });
  const dummy = new THREE.Object3D(), q = new THREE.Quaternion();
  const stretch = new THREE.Matrix4();
  /** warp: 0..1; the rocks stretch along the flight into streaks as the warp builds (brief: shown, not hidden) */
  function placeRocks(t: number, warp = 0) {
    const idx = rockGeo.map(() => 0); const thin = 1 / (1 + 4 * warp); stretch.makeScale(thin, thin, 1 + 60 * warp * warp); // long and thin: streaks, not shards
    for (const r of rocks) { q.setFromAxisAngle(r.ax, r.ph + r.w * t); dummy.position.set(0, 0, 0); dummy.quaternion.copy(q); dummy.scale.setScalar(r.s); dummy.updateMatrix(); dummy.matrix.premultiply(stretch).setPosition(r.p); rockMesh[r.shape].setMatrixAt(idx[r.shape]++, dummy.matrix); }
    rockMesh.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }

  // ---- ships: library models, repainted, noses to -z ---------------------------------------------
  const hero = shipFrom(assets.ships.hero, SHIP_FILES.hero, HERO_PAINT, 8, { core: "#dcecff", jet: "#7fb4ff" }, M, reg); scene.add(hero);
  const pursuerBase = shipFrom(assets.ships.pursuer, SHIP_FILES.pursuer, PURSUER_PAINT, 8, { core: "#ffd27a", jet: "#ffb347" }, M, reg, "#ffb347"); // an amber rim: no blue on the pursuers
  const pursuers = [0, 1, 2].map(() => { const s = pursuerBase.clone(); s.scale.setScalar(1.5); scene.add(s); return s; });
  const tracers = new THREE.InstancedMesh(reg(new THREE.BoxGeometry(0.14, 0.14, 5)), reg(new THREE.MeshBasicMaterial({ color: hdr("#ffb347", 2.2), fog: false })), 6); tracers.frustumCulled = false; scene.add(tracers);

  // ---- warp: streaks that stretch with speed, the planet with its ring ------------------------------
  const NS = 420, wr = rng(21), streak = { th: new Float32Array(NS), r: new Float32Array(NS), p: new Float32Array(NS) };
  const streaks = new THREE.InstancedMesh(reg(new THREE.BoxGeometry(0.07, 0.07, 1)), reg(new THREE.MeshBasicMaterial({ fog: false, transparent: true })), NS); streaks.frustumCulled = false; scene.add(streaks);
  for (let i = 0; i < NS; i++) { streak.th[i] = wr() * 6.283; streak.r[i] = 3.5 + Math.pow(wr(), 1.5) * 38; streak.p[i] = wr(); const k = wr(); streaks.setColorAt(i, k < 0.4 ? col("#ffffff") : k < 0.7 ? col("#6aa8ff") : col("#ffb347")); }
  const RING = 760, pl = planetFrom(assets.planet, RING), planetHaze = { value: 0 };
  const planetMat = M.cel({ kind: "planet", fog: false, haze: planetHaze });
  Object.assign(planetMat.uniforms, { keyDir: { value: new THREE.Vector3(1, 0.35, 0.2).normalize() }, rS: { value: pl.rS }, rIn: { value: pl.rIn }, rOut: { value: pl.rOut }, axis: { value: pl.axis } });
  reg(pl.g);
  const planetZ = zOf(18) - 950, planet = new THREE.Group();
  const pm = new THREE.Mesh(pl.g, planetMat), pInk = new THREE.Mesh(pl.g, M.ink(2.2, { near: 1e6, fog: false, haze: planetHaze }));
  // the ring is part of the opaque model and writes depth: where it crosses in front, it hides the planet
  pm.quaternion.setFromUnitVectors(pl.axis, new THREE.Vector3(Math.sin(0.2) * Math.sin(0.35), Math.cos(0.35), -Math.cos(0.2) * Math.sin(0.35)).normalize()); pInk.quaternion.copy(pm.quaternion);
  planet.add(pm, pInk); planet.position.set(120, 40, planetZ); scene.add(planet);
  const planetDir = new THREE.Vector3(), sDir = new THREE.Vector3();

  // ---- city: Kenney towers along the canyon, windows in floor rows with a few lit, bridges, a paved street
  const cityGroup = new THREE.Group(); scene.add(cityGroup);
  const kinds = towerKinds(assets.towers), NSKY = 6, cr = rng(9), zC0 = zOf(18.2), zC1 = zOf(29.6) - 160;
  const placed: { x: number; z: number; w: number; rot: number; wall: number }[][] = kinds.map(() => []);
  for (let z = zC0; z > zC1; z -= 13) for (const side of [-1, 1]) for (let row = 0; row < 5; row++) {
    if (row > 2 && cr() < 0.4) continue; // the outer rows fill the wide shot
    const zz = z - cr() * 9, c = pathAt(tOfZ(zz)), w = row === 0 ? 8 + cr() * 5 : 10 + cr() * 6, off = 11 + row * 17 + cr() * 7;
    const tall = row === 0 ? cr() < 0.55 : cr() < 0.85, kind = tall ? Math.floor(cr() * NSKY) : NSKY + Math.floor(cr() * (kinds.length - NSKY));
    placed[kind].push({ x: c.x * 0.5 + side * off, z: zz, w, rot: Math.floor(cr() * 4) * Math.PI / 2, wall: Math.floor(cr() * WALLS.length) });
  }
  const towerInk = M.ink(1.6, { near: 40 });
  kinds.forEach((kd, k) => {
    const list = placed[k]; if (!list.length) return;
    for (const part of kd.parts) {
      const isWin = part.name === "window", isWall = part.name === "_defaultMat";
      const im = new THREE.InstancedMesh(reg(part.g), M.cel({ color: part.color, kind: isWin ? "window" : undefined }), list.length);
      list.forEach((b, i) => { dummy.position.set(b.x, 0, b.z); dummy.rotation.set(0, b.rot, 0); dummy.scale.setScalar(b.w); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); if (isWall) im.setColorAt(i, WALLS[b.wall]); });
      im.computeBoundingSphere(); const line = new THREE.InstancedMesh(part.g, towerInk, list.length); line.instanceMatrix = im.instanceMatrix; line.boundingSphere = im.boundingSphere;
      cityGroup.add(im, line);
    }
  });
  // bridges across the lane (code: no model is a bridge), cel shaded, with a blue light bar and amber lamps under each
  const bridgeMat = M.cel({ color: "#5a4030" }), bridgeInk = M.ink(1.8, { near: 40 }), barMat = reg(new THREE.MeshBasicMaterial({ color: hdr("#6aa8ff", 1.8), fog: false })), lampMat = reg(new THREE.MeshBasicMaterial({ color: hdr("#ffc070", 2.0) }));
  const bridgeGeo = reg(smoothNormals(new THREE.BoxGeometry(60, 2.2, 5).toNonIndexed())), barGeo = reg(new THREE.BoxGeometry(40, 0.25, 0.4)), lampGeo = reg(new THREE.BoxGeometry(0.8, 0.3, 0.8));
  for (let i = 0; i < 6; i++) { const z = zOf(20.6 + i * 1.6), c = pathAt(tOfZ(z));
    const b = new THREE.Mesh(bridgeGeo, bridgeMat); b.position.set(c.x * 0.5, 17 + (i % 3) * 3, z); cityGroup.add(b);
    const bi = new THREE.Mesh(bridgeGeo, bridgeInk); bi.position.copy(b.position); cityGroup.add(bi);
    const l = new THREE.Mesh(barGeo, barMat); l.position.set(c.x * 0.5, b.position.y - 1.25, z + 2.6); cityGroup.add(l);
    for (let j = -2; j <= 2; j++) { const lp = new THREE.Mesh(lampGeo, lampMat); lp.position.set(c.x * 0.5 + j * 9, b.position.y - 1.25, z - 1.5); cityGroup.add(lp); } }
  const GN = 160, streetTex = reg(bandTex("street")), GT = 12; streetTex.repeat.set(GN, GN);
  const ground = new THREE.Mesh(reg(new THREE.PlaneGeometry(GT * GN, GT * GN).rotateX(-Math.PI / 2)), reg(new THREE.MeshBasicMaterial({ map: streetTex, transparent: true })));
  cityGroup.add(ground);
  const flashMat = reg(new THREE.MeshBasicMaterial({ color: "#fff1cf", transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  const flash = new THREE.Mesh(reg(new THREE.PlaneGeometry(4, 4)), flashMat); flash.position.z = -0.6; flash.renderOrder = 999; camera.add(flash);

  // ---- post: bloom, vignette, grain; SMAA instead of a multisampled buffer (black-frame-on-nvidia)
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new BloomEffect({ luminanceThreshold: 1.0, luminanceSmoothing: 0.25, intensity: 1.2, mipmapBlur: true, radius: 0.7, resolutionScale: opts.small ? 0.5 : 0.75 });
  const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false }); grain.blendMode.opacity.value = 0.07;
  composer.addPass(new EffectPass(camera, bloom, new VignetteEffect({ offset: 0.32, darkness: 0.6 }), grain));
  if (!opts.small) composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM })));
  let size = { w: 1280, h: 720 }, lastLt = 0;
  const bump = (t: number, [a, b, c]: number[]) => sm(a, b, t) * (1 - sm(b, c, t));

  /** set the looks, the visible sections and every moving world part for time lt (tt: world time, wgt: section weights, warp: 0..1); returns the flash strength */
  function look(lt: number, tt: number, wgt: { a: number; b: number; c: number }, warp: number) {
    lastLt = lt;
    const P = PAL;
    const blend = (k: "top" | "mid" | "bot" | "fog" | "key" | "rim" | "sh", out: THREE.Color) => out.setRGB(P.A[k].r * wgt.a + P.B[k].r * wgt.b + P.C[k].r * wgt.c, P.A[k].g * wgt.a + P.B[k].g * wgt.b + P.C[k].g * wgt.c, P.A[k].b * wgt.a + P.B[k].b * wgt.b + P.C[k].b * wgt.c);
    blend("top", skyU.top.value); blend("mid", skyU.mid.value); blend("bot", skyU.bot.value);
    blend("fog", scene.fog!.color);
    const haze = bump(lt, [16.4, 17.3, 18.9]); // warp to city: the sky and fog go amber and the towers come out of it
    const hz = Math.min(1, haze * 1.15); skyU.top.value.lerp(P.C.fog, hz); skyU.mid.value.lerp(P.C.fog, hz); skyU.bot.value.lerp(P.C.bot, hz); scene.fog!.color.lerp(P.C.fog, hz); // straight to amber: blue sky half-mixed with amber read grey-lavender. The fog goes amber with the sky, so the planet's face (hazed to the fog colour) melts into the same amber
    const dens = haze * 0.03 + P.A.dens * wgt.a + P.B.dens * wgt.b + P.C.dens * wgt.c;
    (scene.fog as THREE.FogExp2).density = dens; U.fogDens.value = dens; (U.fogCol.value as THREE.Color).copy(scene.fog!.color);
    blend("key", U.keyCol.value as THREE.Color); blend("rim", U.rimCol.value as THREE.Color); blend("sh", U.shade.value as THREE.Color);
    U.rimI.value = P.A.rimI * wgt.a + P.B.rimI * wgt.b + P.C.rimI * wgt.c;
    sky.position.copy(camera.position); stars.position.copy(camera.position); starMat.opacity = wgt.a;
    sun.position.set(camera.position.x + 80, camera.position.y + mix(240, 14, wgt.c), camera.position.z - 1500); sun.lookAt(camera.position);
    sun.scale.setScalar(mix(0.5, 1.3, wgt.c)); (sun.material as THREE.MeshBasicMaterial).opacity = 1 - wgt.b;
    // visibility by section
    // the planet is swallowed by the amber haze at 17.3 s, the city is switched on behind that haze and resolves as it thins
    const a = tt < 12.85, b = lt > 11.8 && lt < 17.3, c = lt > 17.25 && lt < WRAP;
    asteroidGroup.visible = a; streaks.visible = b; planet.visible = lt > 11.3 && lt < 17.35; cityGroup.visible = c;
    if (a) placeRocks(lt, warp);
    // Dawid 8: the planet closes in through the whole warp. It lies ahead of the hero along PLANET_DIR (every warp shot looks
    // that way, so it comes into view once and stays); its distance falls steadily from 48 to 1.08 sphere radii, so its disc
    // grows from about 2 deg to 136 deg across and fills the frame by 16.6 s; then its face turns to the amber haze: the ship is in its sky
    const ps = 1, x = clamp((lt - 11.3) / 5.6), f = mix(x, x * x * (3 - 2 * x), 0.3);
    planet.position.copy(hero.position).addScaledVector(PLANET_DIR, pl.rS * Math.exp(mix(Math.log(Math.min(40, 25000 / pl.rS)), Math.log(1.08), f)));
    planetHaze.value = clamp(sm(16.7, 17.3, lt) + (1 - sm(11.3, 12.4, lt)) * 0.6);
    planet.rotation.y = lt * 0.02;
    if (b) {
      // streaks never cross the planet: one whose head or tail is over the disc and ring is hidden
      planetDir.subVectors(planet.position, camera.position); const dP = planetDir.length(); planetDir.divideScalar(dP);
      const cosA = Math.cos(Math.asin(Math.min(1, (RING * ps * 1.05) / dP)) + 0.03);
      const L = 360; streaks.instanceColor!.needsUpdate = false;
      for (let i = 0; i < NS; i++) { const rel = (((streak.p[i] * L + camera.position.z) % L) + L) % L, zw = camera.position.z - rel, th = streak.th[i], r = streak.r[i];
        const len = Math.max(0.01, (0.4 + warp * 22) * (0.5 + 0.5 * Math.sin(i * 12.9))), x = camera.position.x + Math.cos(th) * r, y = camera.position.y + Math.sin(th) * r * 0.75;
        const over = sDir.set(x - camera.position.x, y - camera.position.y, zw - len / 2 - camera.position.z).normalize().dot(planetDir) > cosA || sDir.set(x - camera.position.x, y - camera.position.y, zw + len / 2 - camera.position.z).normalize().dot(planetDir) > cosA;
        dummy.position.set(x, y, zw); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, len); if (over) dummy.scale.setScalar(1e-4); dummy.updateMatrix(); streaks.setMatrixAt(i, dummy.matrix); }
      streaks.instanceMatrix.needsUpdate = true; (streaks.material as THREE.MeshBasicMaterial).opacity = clamp(warp * 1.4) * (1 - sm(16.7, 17.2, lt)); // gone before the city is switched on
    }
    if (c) { (ground.material as THREE.MeshBasicMaterial).opacity = sm(17.3, 18.2, lt); ground.position.set(camera.position.x, 0, camera.position.z); streetTex.offset.set(camera.position.x / GT, -camera.position.z / GT); } // world-fixed: the plane rides with the camera, the paving does not
    const fl = Math.max(bump(lt, FLASH[0]), bump(lt, FLASH[2])); // no flash at 18 s: the warp-to-city change is an amber haze, not a wash
    const fa = fl * 0.55; flashMat.opacity = fa; flash.visible = fa > 0.003; // a pulse, never a solid frame: 0.55 at most
    return fl;
  }

  const rockProxy = [0, 1, 2].map(() => new THREE.Mesh(rockGeo[0], rockMat)); // never added to the scene: only for the probe to measure
  /** the n rocks nearest to p (surface to p) as probe actors, at the pose the last look() gave them; none when the asteroids are hidden */
  function nearestRocks(p: THREE.Vector3, n = 3): [string, "prop", THREE.Object3D, number][] {
    if (!asteroidGroup.visible) return [];
    return rocks.map((r, i) => ({ r, i, d: r.p.distanceTo(p) - r.s })).sort((x, y) => x.d - y.d).slice(0, n).map(({ r, i }, k) => {
      const o = rockProxy[k]; o.geometry = rockGeo[r.shape]; o.position.copy(r.p); o.quaternion.setFromAxisAngle(r.ax, r.ph + r.w * lastLt); o.scale.setScalar(r.s);
      return ["rock" + i, "prop", o, r.s];
    });
  }
  return {
    scene, hero, pursuers, pursuerModel: pursuerBase, tracers, look, nearestRocks, rockCount: rocks.length,
    /** the rocks as spheres, for the weapons' colliders; the field exists while world time < rocksUntil */
    rocks: rocks.map((r) => ({ p: r.p, s: r.s })), rocksUntil: 12.85,
    /** draw the frame the last look() set up */
    draw() { renderer.info.reset(); composer.render(); },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    lower() { renderer.setPixelRatio(1); bloom.resolution.scale = 0.35; composer.setSize(size.w, size.h, false); },
    resize(w: number, h: number) { size = { w, h }; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); composer.setSize(w, h, false); M.res.value.set(w, h); },
    dispose() { composer.dispose(); disposables.forEach((d) => d.dispose()); renderer.dispose(); },
  };
}
