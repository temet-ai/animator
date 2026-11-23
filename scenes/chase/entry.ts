// A fast chase: a small ship is pursued through an asteroid field, warps to a planet, then flies
// low through a city. 30 s loop in three sections. render(t) is a pure function of t: everything
// random is seeded at create, and positions come from tables built at create.
import * as THREE from "three";
import {
  BloomEffect, EffectComposer, EffectPass, RenderPass, VignetteEffect, NoiseEffect, BlendFunction,
  SMAAEffect, SMAAPreset,
} from "postprocessing";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SceneModule } from "../../lib/contract";
import { actors, cameraInfo } from "../../lib/probes";

export const LOOP = 30;
/** the one place the sections' times live; everything else reads these */
export const SECTIONS = { asteroids: [0, 12], warp: [12, 18], city: [18, 30] } as const;
const FLASH = [[12.7, 12.8, 12.95], [17.9, 18.0, 18.12], [29.6, 29.75, 29.9]]; // rise, peak, fall: each at most 0.3 s; the world wraps under the peak of the last one
const WRAP = 29.75;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const col = (h: string) => new THREE.Color(h);

// ---- palette: blue against amber/cream and light against dark, never red against green --------
const PAL = {
  A: { top: col("#0d0a08"), mid: col("#1c1410"), bot: col("#241a12"), fog: col("#2a1c12"), dens: 0.0042, key: col("#ffc27a"), keyI: 2.4, rim: col("#5b9bff"), rimI: 1.3, hs: col("#ffb070"), hg: col("#8a5a30") },
  B: { top: col("#000000"), mid: col("#7fa8f0"), bot: col("#a9c8ff"), fog: col("#7fa8f0"), dens: 0.0016, key: col("#ffffff"), keyI: 2.0, rim: col("#ffb347"), rimI: 1.6, hs: col("#9cc4ff"), hg: col("#1d2f55") },
  C: { top: col("#2b1a1c"), mid: col("#e0781f"), bot: col("#ffd98a"), fog: col("#e89a46"), dens: 0.0058, key: col("#ffb35a"), keyI: 2.2, rim: col("#4f8fff"), rimI: 1.5, hs: col("#ffcf90"), hg: col("#3a2214") },
};
function weights(t: number) {
  const b = sm(12.6, 13.6, t) * (1 - sm(17.4, 18.4, t));
  const c = sm(17.4, 18.4, t) * (1 - sm(29.6, 29.76, t));
  return { a: clamp(1 - b - c), b, c };
}

// ---- the flight: speed table, then the path as functions of time ------------------------------
const speed = (t: number) => 40 + 180 * sm(12.2, 15.0, t) - 170 * sm(15.8, 18.4, t);
const DT = 0.005, T0 = -1;
const NT = Math.round((LOOP - T0) / DT) + 1;
const cum = new Float64Array(NT);
for (let i = 1; i < NT; i++) cum[i] = cum[i - 1] + speed(T0 + (i - 0.5) * DT) * DT;
const cum0 = cum[Math.round(-T0 / DT)];
const zOf = (t: number) => { const f = (t - T0) / DT, i = clamp(Math.floor(f), 0, NT - 2); return -(mix(cum[i], cum[i + 1], f - i) - cum0); };
const tOfZ = (z: number) => { let lo = 0, hi = NT - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (-(cum[m] - cum0) > z) lo = m; else hi = m; } return T0 + lo * DT; };
const ampX = (t: number) => 7 - 5.5 * sm(12.5, 14.5, t) + 4 * sm(17.8, 19.5, t);
const pathX = (t: number) => ampX(t) * (0.7 * Math.sin(0.8 * t) + 0.3 * Math.sin(2.1 * t + 1));
const pathY = (t: number) => mix(3 * Math.sin(1.1 * t), 4 + 1.4 * Math.sin(0.9 * t), sm(17, 18.5, t));
const pathAt = (t: number, out = new THREE.Vector3()) => out.set(pathX(t), pathY(t), zOf(t));

// ---- small builders ---------------------------------------------------------------------------
// ---- library models (CC0, Quaternius Ultimate Space Kit; see assets/LICENSE.md) ---------------------
const SHIP_FILES = { hero: "spaceship-VSxUAFhzbA.glb", pursuer: "spaceship-Jqfed124pQ.glb" };
const ROCK_FILES = ["rock-large-d2VWOdthtR.glb", "rock-34W5ymEePk.glb", "rock-R2UjZAX3By.glb", "rock-HtpdTh3Ld6.glb", "rock-b7gRkv0cEa.glb", "rock-large-54jZKTAt5p.glb", "rock-large-li0YBlBEMz.glb"];
type Assets = { ships: Record<keyof typeof SHIP_FILES, THREE.Object3D>; rocks: THREE.Object3D[] };
async function load(base: string): Promise<Assets> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const get = async (f: string) => (await loader.loadAsync(base + f)).scene;
  const [hero, pursuer, ...rocks] = await Promise.all([get(SHIP_FILES.hero), get(SHIP_FILES.pursuer), ...ROCK_FILES.map(get)]);
  return { ships: { hero, pursuer }, rocks };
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
/** a rock: all its meshes in one geometry, centred, scaled to a bounding radius of 1 */
function rockGeometry(root: THREE.Object3D) {
  const g = mergeGeometries(parts(root).map((p) => p.g))!; g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z); g.computeBoundingSphere(); g.scale(1 / g.boundingSphere!.radius, 1 / g.boundingSphere!.radius, 1 / g.boundingSphere!.radius); return g;
}
type Look = { hull: string; trim: string; cockpit: string; glow: string; length: number };
/** the colours of a model's texture atlas, read back so each vertex can be given a role from the colour the artist painted it */
function atlas(m: THREE.Material) {
  const map = (m as THREE.MeshStandardMaterial).map, img = map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (!img) return null;
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, hsl = { h: 0, s: 0, l: 0 }, tmp = new THREE.Color();
  return (u: number, v: number) => { const px = Math.min(c.width - 1, Math.max(0, Math.floor((((u % 1) + 1) % 1) * c.width))), py = Math.min(c.height - 1, Math.max(0, Math.floor((((v % 1) + 1) % 1) * c.height))), o = (py * c.width + px) * 4; tmp.setRGB(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl); return { ...hsl }; };
}
type Role = "hull" | "trim" | "cockpit" | "glow";
/** blue paint is the cockpit, bright saturated paint the engine glow, dark or saturated paint the trim, the rest the hull */
function roleOf(c: { h: number; s: number; l: number }): Role {
  if (c.s > 0.25 && c.h > 0.5 && c.h < 0.72) return "cockpit";
  if (c.s > 0.5 && c.l > 0.55) return "glow";
  if (c.l < 0.3 || c.s > 0.5) return "trim";
  return "hull";
}
/** a ship from a library model: nose to -z, length `look.length`, hull and trim as vertex colours, cockpit and glow unlit */
function shipFrom(root: THREE.Object3D, look: Look, reg: <T extends { dispose(): void }>(o: T) => T) {
  const ps = parts(root, true);
  const box = new THREE.Box3(); ps.forEach((p) => { p.g.computeBoundingBox(); box.union(p.g.boundingBox!); });
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const turn = size.x > size.z ? Math.PI / 2 : 0; // long axis to z
  const M = new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  ps.forEach((p) => p.g.applyMatrix4(M));
  // nose: the end whose cross-section is narrower; put it at -z
  const spread = (sign: number) => { let n = 0, s = 0; const L = Math.max(size.x, size.z); for (const p of ps) { const pos = p.g.attributes.position; for (let i = 0; i < pos.count; i++) if (pos.getZ(i) * sign > L * 0.25) { n++; s += Math.abs(pos.getX(i)); } } return n ? s / n : 0; };
  if (spread(-1) > spread(1)) ps.forEach((p) => p.g.rotateY(Math.PI)); // the wider end is the tail
  const k = look.length / Math.max(size.x, size.z); ps.forEach((p) => p.g.scale(k, k, k));
  const bb = new THREE.Box3(); ps.forEach((p) => { p.g.computeBoundingBox(); bb.union(p.g.boundingBox!); });
  const colour: Record<Role, THREE.Color> = { hull: new THREE.Color(look.hull), trim: new THREE.Color(look.trim), cockpit: new THREE.Color(look.cockpit), glow: new THREE.Color(look.glow) };
  const lit = { p: [] as number[], n: [] as number[], c: [] as number[] }, solid = { p: [] as number[], n: [] as number[], c: [] as number[] };
  const count: Record<Role, number> = { hull: 0, trim: 0, cockpit: 0, glow: 0 }; let rear = 0;
  for (const part of ps) {
    const pos = part.g.attributes.position, nor = part.g.attributes.normal, uv = part.g.attributes.uv, at = uv ? atlas(part.m) : null;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      // the atlas is dark all over, so paint roles come from where the triangle sits on the ship
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const role: Role = cz > bb.max.z * 0.9 ? "glow" : cy > bb.max.y * 0.55 && cz < bb.min.z * 0.1 && Math.abs(cx) < bb.max.x * 0.3 ? "cockpit" : Math.abs(cx) > bb.max.x * 0.9 || cz > bb.max.z * 0.8 ? "trim" : "hull", cc = colour[role], dst = role === "cockpit" || role === "glow" ? lit : solid; count[role]++;
      for (let j = i; j < i + 3; j++) { dst.p.push(pos.getX(j), pos.getY(j), pos.getZ(j)); dst.n.push(nor.getX(j), nor.getY(j), nor.getZ(j)); dst.c.push(cc.r, cc.g, cc.b); rear = Math.max(rear, pos.getZ(j)); }
    }
  }
  const geo = (d: typeof solid) => { const g = reg(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(d.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(d.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(d.c, 3)); return g; };
  const g = new THREE.Group();
  if (solid.p.length) g.add(new THREE.Mesh(geo(solid), reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, flatShading: true, emissive: colour.hull.clone(), emissiveIntensity: 0.28 }))));
  if (lit.p.length) g.add(new THREE.Mesh(geo(lit), reg(new THREE.MeshBasicMaterial({ vertexColors: true }))));
  // the engine light is code: a short cone and a core at the tail, scaled to the ship
  const u = look.length / 3.2;
  const jet = new THREE.Mesh(reg(new THREE.ConeGeometry(0.18 * u, 1.0 * u, 8).rotateX(Math.PI / 2).translate(0, 0, rear + 0.55 * u)), reg(new THREE.MeshBasicMaterial({ color: look.glow }))); jet.name = "jet"; g.add(jet);
  const core = new THREE.Mesh(reg(new THREE.SphereGeometry(0.12 * u, 16, 12)), reg(new THREE.MeshBasicMaterial({ color: look.glow }))); core.position.z = rear; g.add(core);
  g.userData.triangles = count; g.userData.size = size.toArray().map((v) => +v.toFixed(2));
  return g;
}
function windowTex(seed: number) {
  const r = rng(seed), c = document.createElement("canvas"); c.width = 128; c.height = 256;
  const x = c.getContext("2d")!; x.fillStyle = "#000"; x.fillRect(0, 0, 128, 256);
  const pal = ["#fff1cf", "#ffb347", "#ffb347", "#6aa8ff", "#fff1cf"];
  for (let j = 0; j < 32; j++) for (let i = 0; i < 12; i++) if (r() < 0.34) { x.fillStyle = pal[Math.floor(r() * pal.length)]; x.fillRect(i * 10.6 + 2, j * 8 + 1.5, 6.5, 4.5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function bandTex(kind: "planet" | "sun" | "grid") {
  const c = document.createElement("canvas"); const x = c.getContext("2d")!;
  if (kind === "planet") {
    c.width = 512; c.height = 256; const r = rng(7);
    const bands = ["#f2c27a", "#e0922f", "#fff1cf", "#c9742a", "#f2c27a", "#2f6bd8", "#e0922f", "#fff1cf"];
    let y = 0; while (y < 256) { const h = 10 + r() * 34; x.fillStyle = bands[Math.floor(r() * bands.length)]; x.fillRect(0, y, 512, h); y += h; }
    for (let i = 0; i < 40; i++) { x.fillStyle = "rgba(255,241,207,0.25)"; x.beginPath(); x.ellipse(r() * 512, r() * 256, 20 + r() * 50, 3 + r() * 6, 0, 0, 7); x.fill(); }
  } else if (kind === "sun") {
    c.width = c.height = 256; x.clearRect(0, 0, 256, 256);
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#fff1cf"); gr.addColorStop(1, "#ffb347");
    x.fillStyle = gr; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill();
    x.globalCompositeOperation = "destination-out"; for (let i = 0; i < 8; i++) x.fillRect(0, 130 + i * 16, 256, 2 + i * 1.6);
  } else {
    c.width = c.height = 128; x.fillStyle = "#1a0f0a"; x.fillRect(0, 0, 128, 128); x.fillStyle = "#ffb347"; x.fillRect(0, 0, 128, 3); x.fillRect(0, 0, 3, 128);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (kind === "grid") { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return t;
}

function create(canvas: HTMLCanvasElement, opts: { small: boolean; view?: unknown; assets: unknown }) {
  const assets = opts.assets as Assets;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: true, powerPreference: opts.small ? "low-power" : "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2("#5a3a22", 0.004);
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 4000); scene.add(camera);
  const disposables: { dispose(): void }[] = [];
  const reg = <T extends { dispose(): void }>(o: T) => (disposables.push(o), o);

  // lights: a warm key, a blue rim from the other side, a hemisphere fill
  const hemi = new THREE.HemisphereLight("#ffb070", "#2a1a10", 0.9); scene.add(hemi);
  const key = new THREE.DirectionalLight("#ffc27a", 2.4); key.position.set(-30, 40, 20); scene.add(key);
  const rim = new THREE.DirectionalLight("#5b9bff", 1.3); rim.position.set(40, 10, -30); scene.add(rim);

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

  // ---- asteroids: three rock shapes, instanced, none inside 7 m of the path --------------------
  const ar = rng(5);
  const rockGeo = assets.rocks.map((r) => reg(rockGeometry(r))), NR = rockGeo.length;
  const rockMat = reg(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }));
  type Rock = { p: THREE.Vector3; s: number; ax: THREE.Vector3; w: number; ph: number; shape: number };
  const rocks: Rock[] = [];
  const zA0 = 25, zA1 = zOf(13.3) - 60;
  const near = [[3.2, 1], [6.8, -1], [9.5, 1]];
  for (const [tt, sgn] of near) { const c = pathAt(tt); rocks.push({ p: new THREE.Vector3(c.x + sgn * 6.4, c.y + 0.5, c.z - 6), s: 2.4, ax: new THREE.Vector3(0.3, 1, 0.2).normalize(), w: 0.5, ph: 1, shape: 1 }); }
  while (rocks.length < 260) {
    const z = zA0 + (zA1 - zA0) * ar(), c = pathAt(tOfZ(z)), a = ar() * 6.283, d = 7 + Math.pow(ar(), 0.7) * 70;
    const p = new THREE.Vector3(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.7, z), s = 0.6 + Math.pow(ar(), 3) * 7;
    if (Math.hypot(p.x - c.x, p.y - c.y) < 7 + s) continue;
    rocks.push({ p, s, ax: new THREE.Vector3(ar() - 0.5, ar() - 0.5, ar() - 0.5).normalize(), w: (ar() - 0.5) * 1.2, ph: ar() * 6, shape: Math.floor(ar() * NR) });
  }
  const rockCols = ["#6b5a4c", "#8a6a4a", "#4a4038", "#a17a4f", "#7a6a5a"].map(col);
  const rockMesh = rockGeo.map((_, k) => { const n = rocks.filter((r) => r.shape === k).length; const m = new THREE.InstancedMesh(rockGeo[k], rockMat, n); m.frustumCulled = false; scene.add(m); let j = 0; rocks.forEach((r) => { if (r.shape === k) m.setColorAt(j++, rockCols[Math.floor(ar() * rockCols.length)]); }); return m; });
  const asteroidGroup = new THREE.Group(); rockMesh.forEach((m) => asteroidGroup.add(m)); scene.add(asteroidGroup);
  const dummy = new THREE.Object3D(), q = new THREE.Quaternion();
  function placeRocks(t: number) {
    const idx = rockGeo.map(() => 0);
    for (const r of rocks) { q.setFromAxisAngle(r.ax, r.ph + r.w * t); dummy.position.copy(r.p); dummy.quaternion.copy(q); dummy.scale.setScalar(r.s); dummy.updateMatrix(); rockMesh[r.shape].setMatrixAt(idx[r.shape]++, dummy.matrix); }
    rockMesh.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }

  // ---- ships ----------------------------------------------------------------------------------
  const hero = shipFrom(assets.ships.hero, { hull: "#f4ead2", trim: "#4f8fff", cockpit: "#7fb4ff", glow: "#9cc8ff", length: 8 }, reg); scene.add(hero);
  const pursuers = [0, 1, 2].map((i) => { const s = shipFrom(assets.ships.pursuer, { hull: "#2a2420", trim: "#ffb347", cockpit: "#ffb347", glow: "#ffb347", length: 8 }, reg); s.scale.setScalar(1.5); s.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && (m as any).isMeshStandardMaterial) { m.emissive = new THREE.Color("#3a2616"); m.emissiveIntensity = 0.9; } }); scene.add(s); return s; });
  // metres behind the hero: 26 to 14 over the asteroid section, never closer than 14; spread wide so no wing overlaps the hero's hull
const PD0 = [26, 24, 22], PD1 = [18, 16, 14], PX = [5, 16, 10.5], PY = [1.5, -2, 7];
  const tracers = new THREE.InstancedMesh(reg(new THREE.BoxGeometry(0.12, 0.12, 5)), reg(new THREE.MeshBasicMaterial({ color: "#ffb347", fog: false })), 6); tracers.frustumCulled = false; scene.add(tracers);

  // ---- warp: streaks that stretch with speed, planet with a ring -------------------------------
  const NS = 420, wr = rng(21), streak = { th: new Float32Array(NS), r: new Float32Array(NS), p: new Float32Array(NS) };
  const streaks = new THREE.InstancedMesh(reg(new THREE.BoxGeometry(0.07, 0.07, 1)), reg(new THREE.MeshBasicMaterial({ fog: false, transparent: true })), NS); streaks.frustumCulled = false; scene.add(streaks);
  for (let i = 0; i < NS; i++) { streak.th[i] = wr() * 6.283; streak.r[i] = 3.5 + Math.pow(wr(), 1.5) * 38; streak.p[i] = wr(); const k = wr(); streaks.setColorAt(i, k < 0.4 ? col("#ffffff") : k < 0.7 ? col("#6aa8ff") : col("#ffb347")); }
  const planetTex = reg(bandTex("planet"));
  const planetZ = zOf(18) - 950, planet = new THREE.Group();
  const pm = new THREE.Mesh(reg(new THREE.SphereGeometry(400, 48, 32)), reg(new THREE.MeshStandardMaterial({ map: planetTex, roughness: 1, emissive: "#ffffff", emissiveMap: planetTex, emissiveIntensity: 0.28, fog: false })));
  const ring = new THREE.Mesh(reg(new THREE.RingGeometry(520, 760, 96)), reg(new THREE.MeshBasicMaterial({ color: "#ffd98a", side: THREE.DoubleSide, transparent: true, opacity: 0.55, fog: false })));
  ring.rotation.x = Math.PI / 2 - 0.35; ring.rotation.y = 0.2; planet.add(pm, ring); planet.position.set(120, 40, planetZ); scene.add(planet);

  // ---- city: four height classes, lit windows, bridges, a lit street ---------------------------
  const cityGroup = new THREE.Group(); scene.add(cityGroup);
  const winTex = [reg(windowTex(1)), reg(windowTex(2))];
  const HEIGHTS = [20, 34, 52, 78], cr = rng(9), zC0 = zOf(17.4), zC1 = zOf(29.6) - 160;
  const bldCols = ["#2a1c18", "#3a2418", "#1f1a1c", "#4a2c1c", "#2c2a34"].map(col);
  const bpos: { x: number; z: number; sx: number; sz: number; c: number }[][] = HEIGHTS.map(() => []);
  for (let z = zC0; z > zC1; z -= 13) for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
    const zz = z - cr() * 9, c = pathAt(tOfZ(zz)), off = 11 + row * 17 + cr() * 7, cls = Math.min(3, Math.floor(Math.pow(cr(), 0.8) * (row === 0 ? 3.2 : 4.4)));
    bpos[cls].push({ x: c.x * 0.5 + side * off, z: zz, sx: 7 + cr() * 7, sz: 7 + cr() * 7, c: Math.floor(cr() * bldCols.length) });
  }
  const bMeshes = HEIGHTS.map((h, k) => {
    const g = reg(new THREE.BoxGeometry(1, h, 1)); g.translate(0, h / 2, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * h / 9);
    const m = reg(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, emissive: "#ffffff", emissiveMap: winTex[k % 2], emissiveIntensity: 1.35 }));
    const im = new THREE.InstancedMesh(g, m, Math.max(1, bpos[k].length)); im.count = bpos[k].length; im.frustumCulled = false;
    bpos[k].forEach((b, i) => { dummy.position.set(b.x, 0, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(b.sx, 1, b.sz); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, bldCols[b.c]); });
    cityGroup.add(im); return im;
  });
  // bridges across the lane, with a blue light bar under each
  const bridgeMat = reg(new THREE.MeshStandardMaterial({ color: "#2a1c18", roughness: 0.8 })), barMat = reg(new THREE.MeshBasicMaterial({ color: "#6aa8ff", fog: false }));
  for (let i = 0; i < 6; i++) { const z = zOf(20.6 + i * 1.6), c = pathAt(tOfZ(z));
    const b = new THREE.Mesh(reg(new THREE.BoxGeometry(60, 2.2, 5)), bridgeMat); b.position.set(c.x * 0.5, 17 + (i % 3) * 3, z); cityGroup.add(b);
    const l = new THREE.Mesh(reg(new THREE.BoxGeometry(40, 0.25, 0.4)), barMat); l.position.set(c.x * 0.5, b.position.y - 1.25, z + 2.6); cityGroup.add(l); }
  const gridTex = reg(bandTex("grid")), GT = 12; gridTex.repeat.set(60, 60);
  const ground = new THREE.Mesh(reg(new THREE.PlaneGeometry(GT * 60, GT * 60).rotateX(-Math.PI / 2)), reg(new THREE.MeshBasicMaterial({ map: gridTex })));
  cityGroup.add(ground);
  const flashMat = reg(new THREE.MeshBasicMaterial({ color: "#fff1cf", transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  const flash = new THREE.Mesh(reg(new THREE.PlaneGeometry(4, 4)), flashMat); flash.position.z = -0.6; flash.renderOrder = 999; camera.add(flash);

  // ---- post: bloom, vignette, grain; SMAA instead of a multisampled buffer (black-frame-on-nvidia)
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new BloomEffect({ luminanceThreshold: 0.9, luminanceSmoothing: 0.2, intensity: 1.1, mipmapBlur: true, radius: 0.7, resolutionScale: opts.small ? 0.5 : 0.75 });
  const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false }); grain.blendMode.opacity.value = 0.07;
  composer.addPass(new EffectPass(camera, bloom, new VignetteEffect({ offset: 0.32, darkness: 0.6 }), grain));
  if (!opts.small) composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM })));
  let size = { w: 1280, h: 720 }, last: Record<string, unknown> = {}, shotName = "";
  const SHOTS: [number, number, string][] = [[0, 3, "open"], [3, 6, "side"], [6, 9, "lookback"], [9, 12.6, "overhead"], [12.6, 14.5, "warp-in"], [14.5, 16.5, "planet-pass"], [16.5, 18, "warp-out"], [18, 21, "city-chase"], [21, 24, "street"], [24, 26, "side-city"], [26, 28, "close"], [28, 30, "wide"]];
  const hp = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), cp = new THREE.Vector3();
  const bump = (t: number, [a, b, c]: number[]) => sm(a, b, t) * (1 - sm(b, c, t));

  function render(t: number) {
    const lt = ((t % LOOP) + LOOP) % LOOP, tt = lt >= WRAP ? lt - LOOP : lt; // world time: the flash hides the wrap
    renderer.info.reset();
    const wgt = weights(tt), warp = sm(11.8, 13.4, lt) * (1 - sm(16.5, 17.8, lt));
    // hero and pursuers
    pathAt(tt, hp); const bank = clamp(-(pathX(tt + 0.06) - pathX(tt - 0.06)) / 0.12 * 0.07, -0.6, 0.6), pitch = clamp((pathY(tt + 0.06) - pathY(tt - 0.06)) / 0.12 * 0.05, -0.3, 0.3);
    hero.position.copy(hp); const yaw = -Math.atan2(pathX(tt + 0.06) - pathX(tt - 0.06), Math.max(1, zOf(tt - 0.06) - zOf(tt + 0.06))); hero.rotation.set(pitch, yaw, bank, "YXZ");
    (hero.getObjectByName("jet") as THREE.Mesh).scale.set(1, 1, 0.7 + 0.45 * warp + 0.1 * Math.sin(lt * 40));
    const pvis = lt < 12.85 || (lt >= 25.8 && lt < WRAP) || lt >= WRAP ? 1 : 0;
    pursuers.forEach((s, i) => { const d = mix(PD0[i], PD1[i], sm(0, 12, lt)); s.position.set(hp.x, hp.y, hp.z + d); s.position.x += PX[i] + 1.2 * Math.sin(lt * 1.7 + i); s.position.y += PY[i] + 0.6 * Math.sin(lt * 2.3 + i * 2);
      s.rotation.set(0, 0, -0.25 * Math.sin(lt * 1.7 + i)); s.visible = !!pvis; s.scale.setScalar(1.5); });
    for (let i = 0; i < 6; i++) { const ph = (lt * 1.3 + i / 6) % 1, src = pursuers[i % 3].position; dummy.position.set(mix(src.x, hp.x + (i % 2 ? 9 : 7), ph * 0.8), mix(src.y, hp.y + 2, ph * 0.8), mix(src.z - 3, hp.z + 10, ph * 0.8)); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(pvis ? 1 : 0.0001); dummy.updateMatrix(); tracers.setMatrixAt(i, dummy.matrix); }
    tracers.instanceMatrix.needsUpdate = true;
    // camera: one shot per 2 to 4 s (brief.md), hard cuts between them, a few eased moves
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
    camera.up.set(0, 1, 0); camera.lookAt(Lc); camera.rotateZ(bank * 0.5 + 0.012 * Math.sin(lt * 3.1) * (1 + warp * 3));
    camera.fov = 58 + 38 * warp + 6 * wgt.c; camera.updateProjectionMatrix();
    // section looks
    const P = PAL;
    const blend = (k: "top" | "mid" | "bot" | "fog" | "key" | "rim" | "hs" | "hg", out: THREE.Color) => out.setRGB(P.A[k].r * wgt.a + P.B[k].r * wgt.b + P.C[k].r * wgt.c, P.A[k].g * wgt.a + P.B[k].g * wgt.b + P.C[k].g * wgt.c, P.A[k].b * wgt.a + P.B[k].b * wgt.b + P.C[k].b * wgt.c);
    blend("top", skyU.top.value); blend("mid", skyU.mid.value); blend("bot", skyU.bot.value);
    blend("fog", scene.fog!.color);
    const haze = bump(lt, [17.0, 18.0, 18.9]); // warp to city: the sky and fog go amber and the towers come out of it
    skyU.top.value.lerp(P.C.bot, haze * 0.9); skyU.mid.value.lerp(P.C.bot, haze * 0.9); skyU.bot.value.lerp(P.C.bot, haze * 0.9); scene.fog!.color.lerp(P.C.fog, haze);
    (scene.fog as THREE.FogExp2).density = haze * 0.011 + P.A.dens * wgt.a + P.B.dens * wgt.b + P.C.dens * wgt.c;
    blend("key", key.color); key.intensity = P.A.keyI * wgt.a + P.B.keyI * wgt.b + P.C.keyI * wgt.c;
    blend("rim", rim.color); rim.intensity = P.A.rimI * wgt.a + P.B.rimI * wgt.b + P.C.rimI * wgt.c;
    blend("hs", hemi.color); blend("hg", hemi.groundColor);
    sky.position.copy(camera.position); stars.position.copy(camera.position); starMat.opacity = wgt.a;
    sun.position.set(camera.position.x + 80, camera.position.y + mix(240, 14, wgt.c), camera.position.z - 1500); sun.lookAt(camera.position);
    sun.scale.setScalar(mix(0.5, 1.3, wgt.c)); (sun.material as THREE.MeshBasicMaterial).opacity = 1 - wgt.b;
    // visibility by section
    const a = tt < 12.85, b = lt > 11.8 && lt < 18.8, c = lt > 17.3 && lt < WRAP;
    asteroidGroup.visible = a; streaks.visible = b; planet.visible = lt > 11.8 && lt < 18.8; cityGroup.visible = c;
    if (a) placeRocks(lt);
    if (b) {
      const L = 360; streaks.instanceColor!.needsUpdate = false;
      for (let i = 0; i < NS; i++) { const rel = (((streak.p[i] * L + camera.position.z) % L) + L) % L, zw = camera.position.z - rel, th = streak.th[i], r = streak.r[i];
        dummy.position.set(camera.position.x + Math.cos(th) * r, camera.position.y + Math.sin(th) * r * 0.75, zw); dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, Math.max(0.01, (0.4 + warp * 22) * (0.5 + 0.5 * Math.sin(i * 12.9)))); dummy.updateMatrix(); streaks.setMatrixAt(i, dummy.matrix); }
      streaks.instanceMatrix.needsUpdate = true; (streaks.material as THREE.MeshBasicMaterial).opacity = clamp(warp * 1.4);
    }
    planet.rotation.y = lt * 0.02;
    if (c) { ground.position.set(camera.position.x, 0, camera.position.z); gridTex.offset.set(-camera.position.x / GT, -camera.position.z / GT); }
    const fl = Math.max(bump(lt, FLASH[0]), bump(lt, FLASH[2])); // no flash at 18 s: the warp-to-city change is an amber haze, not a wash
    const fa = fl * 0.55; flashMat.opacity = fa; flash.visible = fa > 0.003; // a pulse, never a solid frame: 0.55 at most
    last = { t: lt, tt, hero: hp.toArray(), camera: camera.position.toArray(), flash: fl, warp, rocks: rocks.length };
    composer.render();
  }
  return {
    render,
    lower() { renderer.setPixelRatio(1); bloom.resolution.scale = 0.35; composer.setSize(size.w, size.h, false); },
    resize(w: number, h: number) { size = { w, h }; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); composer.setSize(w, h, false); },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...last }),
    probe: (name: string) => (name === "actors" ? actors(camera, [["hero", "hero", hero, 3], ...pursuers.map((s, i): [string, "opponent", THREE.Object3D, number] => ["pursuer" + i, "opponent", s, 3])]) : name === "camera" ? cameraInfo(camera, shotName) : name === "models" ? { hero: hero.userData, pursuer: pursuers[0].userData } : name === "ship" ? last : name === "pursuers" ? pursuers.map((s) => s.position.toArray()) : undefined),
    dispose() { composer.dispose(); disposables.forEach((d) => d.dispose()); renderer.dispose(); },
  };
}

const scene: SceneModule = { LOOP, SECTIONS: [12, 18], POSTER_T: 2.5, load, create };
export default scene;
