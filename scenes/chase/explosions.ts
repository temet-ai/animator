// Dawid 11: the hits explode. Every hit the weapons plan (lib/weapons.ts probe) becomes a burst: a hot white
// core, a fireball that cools from yellow to red, an expanding shock ring, rock chips (or hull shards) flung out
// and tumbling, streak sparks, smoke that lingers and drifts for seconds, and light from the blast thrown on the
// hulls and rocks around it (the cel shader's blast uniforms, world.ts). A rock hit by a burst shatters: it is
// gone after its last bolt. All planned at create from the weapons' pure hit list, so any t is drawn alone.
import * as THREE from "three";
import { heroPos } from "./motion";
import type { RockCollider } from "./weapons";

type Hit = { name: string; t: number; point: number[] };
interface Blast { t: number; R: number; hull: boolean; first: boolean; seed: number; at: (t: number, out: THREE.Vector3) => THREE.Vector3; vel: THREE.Vector3; n: THREE.Vector3 }

const BB_V = /* glsl */ `
attribute vec4 iCol; attribute vec3 iK; varying vec2 vUv; varying vec4 vC; varying vec3 vK;
void main() {
  vec3 c = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float s = length(instanceMatrix[0].xyz);
  float cr = cos(iK.z), sr = sin(iK.z); vec2 p = mat2(cr, sr, -sr, cr) * position.xy;
  vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += p * s; gl_Position = projectionMatrix * mv;
  vUv = uv; vC = iCol; vK = iK;
}`;
const BB_F = /* glsl */ `
uniform float smoke; varying vec2 vUv; varying vec4 vC; varying vec3 vK;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 q = vUv * 2.0 - 1.0; float r = length(q), a;
  float lump = n2(q * 2.3 + vK.y * 17.0) * 0.65 + n2(q * 5.1 - vK.y * 9.0) * 0.35;
  if (vK.x > 0.5) { // the shock ring: a thin bright band, broken a little
    // a bright leading edge with a faint haze inside it, torn into arcs by noise so it reads as gas, not a drawn circle
    float ang = atan(q.y, q.x), tear = n2(vec2(ang * 2.2 + vK.y * 3.0, vK.y * 5.0)) * 0.6 + n2(vec2(ang * 7.0, vK.y * 11.0)) * 0.4;
    float rag = n2(q * 6.0 + vK.y * 7.0), edge = 0.8 + (tear - 0.5) * 0.12 + (rag - 0.5) * 0.06, wd = 0.02 + 0.05 * rag;
    a = exp(-pow((r - edge) / wd, 2.0)) * smoothstep(0.3, 0.7, tear) * (0.6 + 0.8 * rag);
  } else {
    // a lumpy body: three scales of noise eat into the edge and the inside, so a puff is a billow, never a disc
    float fine = n2(q * 9.0 + vK.y * 3.1);
    float body = 1.0 - smoothstep(0.15, 1.0, r + (lump - 0.5) * 0.8 + (fine - 0.5) * 0.25);
    a = smoothstep(0.0, 0.55, body - (1.0 - lump) * 0.35);
    a = smoke > 0.5 ? a * (0.6 + 0.4 * fine) : pow(a, 1.2) * (0.35 + 0.9 * lump * fine);
  }
  a *= vC.a; if (a < 0.003) discard;
  // fire: hotter and paler in the middle of a lump, redder and darker at its billowing edge
  float rr = r + (lump - 0.5) * 0.5;
  vec3 fc = mix(vec3(vC.r) * vec3(1.1, 1.0, 0.85), vC.rgb, smoothstep(0.0, 0.4, rr)); // white-hot in the middle
  fc = mix(fc, vC.rgb * vec3(0.45, 0.12, 0.05), smoothstep(0.45, 0.95, rr)); // deep red at the billowing edge
  if (vK.x > 0.5) fc = vC.rgb;
  gl_FragColor = smoke > 0.5 ? vec4(vC.rgb * (0.65 + 0.6 * lump) * (1.1 - 0.35 * r), a) : vec4(fc * a, 1.0);
}`;

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const sm = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const drag = (v: number, a: number, k: number) => (v * (1 - Math.exp(-k * a))) / k; // distance travelled under drag k

function billboards(max: number, smoke: boolean) {
  const g = new THREE.PlaneGeometry(2, 2);
  const col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), k = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  col.setUsage(THREE.DynamicDrawUsage); k.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iCol", col); g.setAttribute("iK", k);
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: BB_V, fragmentShader: BB_F, uniforms: { smoke: { value: smoke ? 1 : 0 } }, transparent: true, depthWrite: false,
    blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false }), max);
  m.frustumCulled = false; m.count = 0; m.renderOrder = smoke ? 5 : 6;
  return { m, col, k };
}

export function createExplosions(scene: THREE.Scene, hits: Hit[], rocks: RockCollider[], blast: { blastP: THREE.IUniform; blastC: THREE.IUniform }, shatter: (k: number, t: number) => void) {
  // one blast per target per volley: the bolts of one burst on one thing are one explosion. A rock blows at its
  // last bolt (the first ones chip it), a hull at its first (the hero flies on, trailing smoke)
  const byTarget = new Map<string, Hit[][]>();
  [...hits].sort((a, b) => a.t - b.t).forEach((h) => { const v = byTarget.get(h.name) ?? []; const last = v[v.length - 1]; if (last && h.t - last[last.length - 1].t < 0.45) last.push(h); else v.push([h]); byTarget.set(h.name, v); });
  const blasts: Blast[] = []; const v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  byTarget.forEach((vols, name) => vols.forEach((vol, j) => {
    const seed = blasts.length * 97 + j * 13 + 7;
    if (name.startsWith("rock")) {
      const k = +name.slice(4), r = rocks[k], h = vol[vol.length - 1], p = new THREE.Vector3(...h.point), n = p.clone().sub(r.p).normalize();
      const c = r.p.clone().lerp(p, r.s > 3.5 ? 0.85 : 0.35); // a big rock is cratered at its face; a small one goes up from its middle
      if (r.s <= 3.5) shatter(k, h.t); // gone as it goes off: the core is inside it
      blasts.push({ t: h.t, R: Math.min(5, Math.max(3.4, r.s * 1.3)) * (1 + 0.12 * (vol.length - 1)), hull: false, first: true, seed, at: (_t, out) => out.copy(c), vel: new THREE.Vector3(), n });
    } else if (name === "hero") {
      // every bolt that lands on the hull bursts; the first of a volley sets it smoking
      vol.forEach((h, m) => { const rel = new THREE.Vector3(...h.point).sub(heroPos(h.t, v0)).multiplyScalar(0.7);
        const vel = heroPos(h.t + 0.02, v1).clone().sub(heroPos(h.t, v0)).divideScalar(0.02);
        blasts.push({ t: h.t, R: m ? 1.6 : 2.6, hull: true, first: m === 0, seed: seed + m * 31, at: (t, out) => heroPos(t, out).add(rel), vel, n: rel.clone().normalize() }); });
    }
  }));

  const fire = billboards(420, false), smoke = billboards(360, true);
  // chips: low-poly rock (or hull plate) bits, faceted by a shade per face, glowing hot then cooling
  const chipGeo = new THREE.IcosahedronGeometry(1, 0); { const n = chipGeo.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i += 3) { const s = [1, 0.62, 0.38, 0.8, 0.5, 0.28][(i / 3) % 6]; for (let j = 0; j < 9; j++) c[i * 3 + j] = s; } chipGeo.setAttribute("color", new THREE.BufferAttribute(c, 3)); }
  chipGeo.scale(1, 0.6, 0.8);
  const chips = new THREE.InstancedMesh(chipGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 480); chips.frustumCulled = false; chips.count = 0;
  chips.setColorAt(0, new THREE.Color()); chips.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 1), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 400);
  sparks.frustumCulled = false; sparks.count = 0; sparks.setColorAt(0, new THREE.Color()); sparks.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  scene.add(fire.m, smoke.m, chips, sparks);

  // each blast's particles, seeded once
  type P = { d: THREE.Vector3; v: number; s: number; w: number; ax: THREE.Vector3; ph: number; born: number; life: number; tint: number };
  const parts = blasts.map((b) => {
    const r = rng(b.seed), dirs = (n: number, bias: number) => Array.from({ length: n }, () => { const d = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (d.lengthSq() < 1e-4) d.set(0, 1, 0); return d.normalize().addScaledVector(b.n, bias).normalize(); });
    const mk = (d: THREE.Vector3, v: number, s: number, born: number, life: number): P => ({ d, v, s, w: (r() - 0.5) * 14, ax: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), ph: r() * 6, born, life, tint: r() });
    const R = b.R;
    return {
      ball: dirs(b.hull ? 8 : 20, 0.3).map((d) => mk(d, R * (0.6 + r() * 1.6), R * (0.4 + r() * 0.5), r() * 0.15, 1.0 + r() * 0.8)),
      chip: [...dirs(b.hull ? 12 : 30, 0.5).map((d) => mk(d, R * (3 + r() * 6), (b.hull ? 0.09 : 0.17) * R * (0.5 + r() * r() * 2.2), 0, 1.8 + r() * 1.6)),
        ...(b.hull ? [] : dirs(5, 0.2).map((d) => { const p = mk(d, R * (1 + r() * 1.5), R * (0.3 + r() * 0.15), 0, 4.5); p.w *= 0.25; return p; }))], // the rock's halves and quarters, slow and turning
      spark: dirs(b.hull ? 8 : 12, 0.4).map((d) => mk(d, 26 + r() * 40, 0, 0, 0.35 + r() * 0.35)),
      smoke: dirs(b.hull ? (b.first ? 12 : 3) : 18, 0.35).map((d, i) => mk(d, R * (0.6 + r() * 1.2), R * (0.7 + r() * 0.6), b.hull ? 0.05 + i * 0.11 : 0.12 + r() * 0.4, 3.2 + r() * 1.6)),
    };
  });

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color();
  const hot = new THREE.Color(), cold = new THREE.Color();
  const fireAt = (age: number, out: THREE.Color) => { // white-yellow, orange, deep red, as HDR (the bloom picks up over 1)
    if (age < 0.15) return out.setRGB(3.4, 2.4, 1.1).lerp(hot.setRGB(3.0, 1.3, 0.35), age / 0.15);
    return out.setRGB(3.0, 1.3, 0.35).lerp(cold.setRGB(1.0, 0.2, 0.05), sm(0.15, 1.1, age));
  };
  const lightsP = blast.blastP.value as THREE.Vector4[], lightsC = blast.blastC.value as THREE.Color[];

  return {
    update(t: number) {
      let nf = 0, ns = 0, nc = 0, nk = 0;
      const lit: { i: number; p: THREE.Vector3; R: number }[] = [];
      const put = (o: ReturnType<typeof billboards>, n: number, p: THREE.Vector3, size: number, c: THREE.Color, a: number, ring: number, seed: number, rot: number) => {
        o.m.setMatrixAt(n, M.compose(p, Q.identity(), S.setScalar(size))); o.col.setXYZW(n, c.r, c.g, c.b, a); o.k.setXYZ(n, ring, seed, rot);
      };
      blasts.forEach((b, bi) => {
        const age = t - b.t; if (age < 0 || age > 5.2) return;
        const pp = parts[bi], R = b.R; b.at(t, C);
        // light: a sharp peak as it goes off, dying over half a second
        const li = (age < 0.04 ? age / 0.04 : Math.exp(-(age - 0.04) * 3.5)) * (b.hull ? 3.5 : 8);
        if (li > 0.02) lit.push({ i: li, p: C.clone(), R: R * (b.hull ? 10 : 18) });
        // core: a white-hot point that swells fast and is gone in a quarter second
        if (age < 0.28 && nf < 420) put(fire, nf++, C, R * (0.25 + 0.4 * sm(0, 0.05, age)) * (1 - 0.5 * sm(0.1, 0.35, age)), col.setRGB(4.2, 3.6, 2.6), 1 - sm(0.08, 0.35, age), 0, b.seed, 0);
        // fireball: lumps pushed out from the core, growing as they cool
        for (const q of pp.ball) { const a = age - q.born; if (a < 0 || a > q.life || nf >= 420) continue; const k = a / q.life;
          X.copy(C).addScaledVector(q.d, R * 0.25 + drag(q.v, a, 3)).addScaledVector(b.vel, b.hull ? -drag(1, a, 2) * 0.5 : 0);
          put(fire, nf++, X, q.s * (0.5 + 1.0 * sm(0, 0.5, k)), fireAt(a, col), (1 - sm(0.4, 1, k)) * 0.85, 0, q.ph + a * 0.6, q.ph + a * q.w * 0.1); }
        // the shock ring: out fast, thinning, gone by 0.6 s
        if (age < 0.6 && nf < 420) put(fire, nf++, C, R * (0.6 + (b.hull ? 1.6 : 3.2) * (1 - Math.pow(1 - age / 0.6, 3))), col.setRGB(2.8, 1.6, 0.7).lerp(hot.setRGB(1.4, 0.45, 0.15), sm(0, 0.5, age)), (1 - sm(0.05, 0.6, age)) * (b.hull ? 0.5 : 0.9), 1, b.seed * 0.37, b.seed);
        // chips: flung out, slowing, tumbling, glowing then cooling to rock colour (they stay lit by the blast first)
        for (const q of pp.chip) { if (age > q.life || nc >= 480) continue;
          X.copy(b.at(b.t, X)).addScaledVector(q.d, drag(q.v, age, 0.5)).addScaledVector(b.vel, b.hull ? drag(1, age, 1.5) * 0.4 : 0);
          Q.setFromAxisAngle(q.ax, q.ph + q.w * age); const fade = 1 - sm(q.life - 0.4, q.life, age);
          chips.setMatrixAt(nc, M.compose(X, Q, S.setScalar(q.s * fade)));
          const heat = Math.exp(-age * 1.6) * (0.55 + 0.45 * q.tint); col.setRGB(b.hull ? 0.6 : 0.5, b.hull ? 0.58 : 0.4, b.hull ? 0.62 : 0.32).lerp(hot.setRGB(2.2, 0.6, 0.15), heat);
          chips.setColorAt(nc++, col); }
        // sparks: fast, thin, along their path
        for (const q of pp.spark) { if (age > q.life || nk >= 400) continue; const d = drag(q.v, age, 2.5), k = age / q.life, len = Math.max(0.05, q.v * (0.005 + 0.022 * q.tint) * (1 - k));
          X.copy(b.at(b.t, X)).addScaledVector(q.d, d - len / 2); sparks.setMatrixAt(nk, M.compose(X, Q.setFromUnitVectors(Z, q.d), S.set(1.2 - 0.6 * q.tint, 1.2 - 0.6 * q.tint, len)));
          sparks.setColorAt(nk++, col.setRGB(4, 2.6, 1.2).lerp(hot.setRGB(1.6, 0.35, 0.08), k).multiplyScalar(0.5 + q.tint)); }
        // smoke: puffs that billow out slowly, grow, darken from fire-lit to grey and fade over 3 to 5 s. On a hull they
        // are left along the path as the ship flies on
        for (const q of pp.smoke) { const a = age - q.born; if (a < 0 || a > q.life || ns >= 360) continue; const k = a / q.life;
          X.copy(b.at(b.t + q.born, X)).addScaledVector(q.d, drag(q.v, a, 0.6) + R * 0.25).addScaledVector(b.vel, b.hull ? drag(0.8, a, 0.25) : 0);
          const g = (b.hull ? 0.3 : 0.42) + 0.14 * q.tint; col.setRGB(g * 1.05, g, g * 0.95).lerp(hot.setRGB(1.6, 0.7, 0.25), Math.exp(-a * 4));
          put(smoke, ns++, X, q.s * (b.hull ? 0.55 : 1) * (0.7 + 1.6 * Math.sqrt(k)), col, sm(0, 0.12, a) * (1 - sm(0.3, 1, k)) * (b.hull ? 0.6 : 0.85), 0, q.ph + a * 0.15, q.ph + a * q.w * 0.04); }
      });
      fire.m.count = nf; smoke.m.count = ns; chips.count = nc; sparks.count = nk;
      for (const o of [fire, smoke]) { o.m.instanceMatrix.needsUpdate = true; o.col.needsUpdate = true; o.k.needsUpdate = true; }
      chips.instanceMatrix.needsUpdate = true; chips.instanceColor!.needsUpdate = true; sparks.instanceMatrix.needsUpdate = true; sparks.instanceColor!.needsUpdate = true;
      lit.sort((a, b) => b.i - a.i);
      for (let i = 0; i < lightsP.length; i++) { const l = lit[i]; if (l) { lightsP[i].set(l.p.x, l.p.y, l.p.z, l.R); lightsC[i].setRGB(1, 0.62, 0.3).multiplyScalar(l.i); } else { lightsP[i].set(0, -1e6, 0, 1); lightsC[i].setRGB(0, 0, 0); } }
    },
    probe(t: number) { return blasts.map((b) => ({ t: +b.t.toFixed(3), R: +b.R.toFixed(2), hull: b.hull, at: b.at(Math.max(t, b.t), new THREE.Vector3()).toArray().map((v) => +v.toFixed(1)), age: +(t - b.t).toFixed(2) })); },
    dispose() { for (const m of [fire.m, smoke.m, chips, sparks]) { scene.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } },
  };
}
