// The round stage cover: a two-tier stage with two flights of stairs, rings of bulbs, a ring of
// light panels, and four groups of figures that walk in step with a 121.3 BPM beat.
//
// Everything is made in code: no models, textures or fonts are downloaded. Figures are turned on a
// lathe from profiles (figures.ts), one InstancedMesh per body part and group. Their feet are planted on the ground and the
// knees solved with two-bone IK, so a foot never slides: a group's speed is its stride length times
// its steps per second, and its stride divides its loop exactly.
//
// Time runs in a 32-bar loop (63.3 s). The lights play four 8-bar stages over it, and each group's
// stride is chosen so its figures are back on the same spots, on the same foot, when the loop ends.
import * as THREE from "three";
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  VignetteEffect,
  NoiseEffect,
  BlendFunction,
  SMAAEffect,
  SMAAPreset,
} from "postprocessing";
import { lathe, type P } from "./figures";
import {
  Figure,
  MOVES,
  prepare,
  type Cast,
  type Move,
  type Template,
} from "./skinned";
export { loadCast } from "./skinned";

export const BPM = 121.3;
export const BEAT = 60 / BPM;
export const LOOP_BEATS = 128;
export const LOOP = LOOP_BEATS * BEAT;
/** The poster frame and the moment playback starts from, in seconds into the loop. */
export const POSTER_T = 56.3 * BEAT; // bar 15: most of the light columns are up, two bars before the full stage

// Palette: the site's night, paper, amber and red, plus an ultramarine and warm stage blacks.
const C = {
  sky: new THREE.Color("#07070b"),
  vinyl: new THREE.Color("#141117"),
  drum: new THREE.Color("#2a1416"),
  drumTop: new THREE.Color("#1b1416"),
  label: new THREE.Color("#c8341f"),
  stair: new THREE.Color("#3a3036"),
  ink: new THREE.Color("#05060d"),
  paper: new THREE.Color("#f3efe4"),
  bone: new THREE.Color("#e8dfc8"),
  amber: new THREE.Color("#ffb23f"),
  red: new THREE.Color("#e3262b"),
  blue: new THREE.Color("#2f4fe0"),
  char: new THREE.Color("#34303a"),
};

// ---- Stage dimensions -------------------------------------------------------------------------

const FLOOR_R = 7.4;
const TIER_R = 2.9;
const TIER_H = 1.2;
const DRUM_R = 1.25;
const DRUM_H = 2.15;
const RISE = 0.2;
const TREADS = 5; // treads between the floor and the tier: heights 0.2 .. 1.0
const STAIR_W = 1.05;
const TREAD = 0.34;
const PANEL_R = 14.5;
const PANELS = 32;
const CELLS = 7;

type Flight = { angle: number; top: number; depth: number };

/** Height of the stage at a point. */
function groundAt(x: number, z: number, flights: Flight[]): number {
  const r = Math.hypot(x, z);
  if (r < DRUM_R) return DRUM_H;
  if (r < TIER_R) return TIER_H;
  for (const f of flights) {
    const u = x * Math.cos(f.angle) + z * Math.sin(f.angle);
    const v = -x * Math.sin(f.angle) + z * Math.cos(f.angle);
    if (u <= 0 || Math.abs(v) > STAIR_W / 2) continue;
    if (u < f.top) return TIER_H;
    const k = Math.floor((u - f.top) / f.depth);
    if (k < TREADS) return (TREADS - k) * RISE;
  }
  return 0;
}

// ---- Paths ------------------------------------------------------------------------------------

/** A closed path in the floor plane, resampled at even spacing so lookups are O(1). */
class Path {
  readonly n: number;
  readonly L: number;
  private xs: Float64Array;
  private zs: Float64Array;
  constructor(points: [number, number][], smooth = 0) {
    let pts = resample(points, 0.01);
    if (smooth > 0) pts = average(pts, Math.round(smooth / 0.01));
    pts = resample(pts, 0.01);
    this.n = pts.length;
    this.xs = new Float64Array(pts.map((p) => p[0]));
    this.zs = new Float64Array(pts.map((p) => p[1]));
    this.L = loopLength(pts);
  }
  /** Position and unit tangent at arc length s (wraps). */
  at(s: number, out: { x: number; z: number; tx: number; tz: number }) {
    const u = (((s / this.L) % 1) + 1) % 1;
    const f = u * this.n;
    const i = Math.floor(f);
    const t = f - i;
    const a = i % this.n;
    const b = (i + 1) % this.n;
    out.x = this.xs[a] + (this.xs[b] - this.xs[a]) * t;
    out.z = this.zs[a] + (this.zs[b] - this.zs[a]) * t;
    const c = (i + 2) % this.n;
    const p = (i - 1 + this.n) % this.n;
    let tx = this.xs[c] - this.xs[p];
    let tz = this.zs[c] - this.zs[p];
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    out.tx = tx;
    out.tz = tz;
    return out;
  }
}

function loopLength(pts: [number, number][]) {
  let L = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    L += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return L;
}

function resample(pts: [number, number][], step: number): [number, number][] {
  const L = loopLength(pts);
  const n = Math.max(8, Math.round(L / step));
  const ds = L / n;
  const out: [number, number][] = [];
  let i = 0;
  let acc = 0; // arc length at pts[i]
  for (let k = 0; k < n; k++) {
    const target = k * ds;
    for (;;) {
      const a = pts[i % pts.length];
      const b = pts[(i + 1) % pts.length];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + seg >= target || i > pts.length * 2) {
        const t = seg > 0 ? (target - acc) / seg : 0;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        break;
      }
      acc += seg;
      i++;
    }
  }
  return out;
}

function average(pts: [number, number][], half: number): [number, number][] {
  const n = pts.length;
  return pts.map((_, i) => {
    let x = 0;
    let z = 0;
    for (let k = -half; k <= half; k++) {
      const p = pts[(i + k + n) % n];
      x += p[0];
      z += p[1];
    }
    return [x / (2 * half + 1), z / (2 * half + 1)] as [number, number];
  });
}

function ring(r: number, dir: 1 | -1, start = 0): [number, number][] {
  const n = Math.ceil(r * 80);
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = start + (dir * i * 2 * Math.PI) / n;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** The stair group's loop: half the floor, up one flight, half the tier, down the other flight. */
function stairLoop(
  rFloor: number,
  rTier: number,
  upAngle: number,
): [number, number][] {
  const pts: [number, number][] = [];
  const down = upAngle + Math.PI;
  const arc = (r: number, a0: number, a1: number) => {
    const n = Math.ceil(Math.abs(a1 - a0) * r * 60);
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  };
  const line = (a: number, r0: number, r1: number) => {
    const n = Math.ceil(Math.abs(r1 - r0) * 60);
    for (let i = 0; i < n; i++) {
      const r = r0 + ((r1 - r0) * i) / n;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  };
  arc(rFloor, down, upAngle + 2 * Math.PI); // floor half, anticlockwise to the up flight
  line(upAngle, rFloor, rTier); // in and up
  arc(rTier, upAngle, down); // tier half
  line(down, rTier, rFloor); // out and down
  return pts;
}

// ---- Groups -----------------------------------------------------------------------------------

type ArmStyle = "stiff" | "pump" | "raise" | "swing";

type GroupSpec = {
  name: string;
  count: number;
  /** Steps between one figure and the next (a power of two, so 128 beats always divides). */
  gap: number;
  /** Steps per beat. */
  rate: number;
  scale: number;
  arms: ArmStyle;
  /**
   * What the group does in each of the loop's four 8-bar stages: walk its path, or stop where it
   * is, turn to face out (or in) and clap or jump on the beat.
   */
  moves: [Move, Move, Move, Move];
  /** Which way the group faces when it stops: 1 out, -1 in. */
  facing: 1 | -1;
  /** Costume colours by the character's material names; the rest keep the model's own. */
  palette: Record<string, THREE.Color>;
};

type Group = GroupSpec & {
  path: Path;
  stride: number;
  /** Arc length of the first plant, so stair group footfalls land on treads. */
  phase: number;
  dir: 1;
  /** The character's size, and how much faster or slower than written its walk plays. */
  modelScale: number;
  timeScale: number;
};

// ---- Toon materials ---------------------------------------------------------------------------

function toonRamp() {
  // shadow steps lean to umber and maroon rather than grey, as a painted cel would
  const data = new Uint8Array(
    [
      [62, 30, 40, 255],
      [150, 112, 104, 255],
      [255, 250, 244, 255],
    ].flat(),
  );
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function outlineMaterial(width: number) {
  const m = new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>\n transformed += normalize(normal) * ${width.toFixed(4)};`,
    );
  };
  return m;
}

// ---- The floor's rings ------------------------------------------------------------------------

const FLOOR_RINGS = 9;

function vinylMaterial(
  inner: number,
  outer: number,
  base: THREE.Color,
  rings: number,
) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: base.clone() },
      uLight: { value: C.amber.clone() },
      uLevels: { value: new Array(rings).fill(0) },
      uInner: { value: inner },
      uOuter: { value: outer },
      fogColor: { value: C.sky.clone() },
      fogNear: { value: 0 },
      fogFar: { value: 1 },
    },
    defines: { RINGS: rings },
    fog: true,
    vertexShader: /* glsl */ `
      varying vec2 vXZ;
      #include <fog_pars_vertex>
      void main() {
        vXZ = position.xz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase; uniform vec3 uLight;
      uniform float uLevels[RINGS]; uniform float uInner; uniform float uOuter;
      varying vec2 vXZ;
      #include <fog_pars_fragment>
      void main() {
        float r = length(vXZ);
        // fine grooves, then the lit rings between them
        float groove = 0.5 + 0.5 * sin(r * 120.0);
        vec3 col = uBase * (0.82 + 0.18 * groove);
        float span = (uOuter - uInner) / float(RINGS);
        float idx = (r - uInner) / span;
        float i = floor(idx);
        float f = fract(idx);
        float lit = 0.0;
        for (int k = 0; k < RINGS; k++) { if (float(k) == i) lit = uLevels[k]; }
        float inside = step(0.0, idx) * step(idx, float(RINGS));
        float band = smoothstep(0.42, 0.475, f) * (1.0 - smoothstep(0.525, 0.58, f));
        col += uLight * band * inside * (0.025 + lit * 1.5);
        // a soft spill of the lit ring onto the vinyl around it
        col += uLight * inside * lit * 0.10 * (1.0 - abs(f - 0.5) * 2.0);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ---- The scene --------------------------------------------------------------------------------

export type StageHandle = {
  /** Render the frame at loop time t (seconds). */
  render: (t: number) => void;
  resize: (w: number, h: number) => void;
  /** Drop to a cheaper look on a device that cannot keep up: 1x pixels, a smaller bloom. */
  lower: () => void;
  dispose: () => void;
  feet: () => unknown[];
  stats: () => { calls: number; triangles: number; clampedBy: number };
};

export type StageOptions = {
  /** A phone or a small screen: no MSAA, a cheaper bloom. */
  small: boolean;
  /** The characters, loaded with loadCast before the scene is built. */
  cast: Cast;
  /** A fixed camera (position and target), for checking details frame by frame. */
  view?: { from: [number, number, number]; to: [number, number, number] };
};

export function createStage(
  canvas: HTMLCanvasElement,
  opts: StageOptions,
): StageHandle {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    stencil: false,
    depth: true,
    powerPreference: opts.small ? "low-power" : "high-performance",
  });
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, opts.small ? 1.5 : 1.5),
  );
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  scene.background = C.sky.clone();
  scene.fog = new THREE.Fog(C.sky, 17, 42);

  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 80);

  const hemi = new THREE.HemisphereLight("#b88a74", "#3a1c18", 0.8);
  scene.add(hemi);
  const key = new THREE.DirectionalLight("#fff1dc", 2.9);
  key.position.set(4, 10, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#ffb23f", 2.2);
  rim.position.set(-6, 4, -8);
  scene.add(rim);

  const ramp = toonRamp();
  const toon = (color: THREE.Color, emissive?: THREE.Color) =>
    new THREE.MeshToonMaterial({
      color,
      gradientMap: ramp,
      emissive: emissive ?? new THREE.Color(0),
    });
  const disposables: { dispose: () => void }[] = [ramp];
  const track = <T extends { dispose: () => void }>(x: T) => {
    disposables.push(x);
    return x;
  };

  // ---- Groups and their paths. Strides are fitted to each loop. ----

  const specs: GroupSpec[] = [
    {
      // the outer ring: blue suits with amber detail
      name: "outer",
      moves: ["walk", "walk", "clap", "walk"],
      facing: -1,
      count: 10,
      gap: 8,
      rate: 1,
      scale: 1.08,
      arms: "stiff",
      palette: {
        Shirt: C.blue,
        Pants: C.ink.clone().lerp(C.blue, 0.25),
        Details: C.paper,
        TieTexture: C.amber,
      },
    },
    {
      // the stairs: black tops, bone-white trousers
      name: "stairs",
      moves: ["walk", "walk", "walk", "walk"],
      facing: 1,
      count: 10,
      gap: 8,
      rate: 1,
      scale: 1.0,
      arms: "swing",
      palette: { Shirt: C.ink.clone().lerp(C.char, 0.7), Pants: C.bone },
    },
    {
      // the tier: red tracksuit jackets with white trim, white trainers
      name: "tier",
      moves: ["clap", "walk", "jump", "clap"],
      facing: 1,
      count: 6,
      gap: 4,
      rate: 1,
      scale: 0.92,
      arms: "pump",
      palette: {
        Jacket: C.red,
        LightJacket: C.paper,
        Shirt: C.paper,
        Pants: C.red.clone().multiplyScalar(0.75),
        Shoes: C.paper,
        Hair: new THREE.Color("#1a1218"),
        HairBase: new THREE.Color("#1a1218"),
      },
    },
    {
      // the top: amber dresses, arms up
      name: "top",
      moves: ["jump", "clap", "jump", "walk"],
      facing: 1,
      count: 3,
      gap: 4,
      rate: 1,
      scale: 0.86,
      arms: "raise",
      palette: { Dress: C.amber, Shoes: C.amber.clone().multiplyScalar(0.5) },
    },
  ];

  const UP_ANGLE = -Math.PI * 0.18; // the up flight sits front right of the opening shot
  const R_STAIR_FLOOR = 5.55;
  const R_STAIR_TIER = 2.5;

  const paths: Record<string, Path> = {
    outer: new Path(ring(6.55, 1)),
    stairs: new Path(stairLoop(R_STAIR_FLOOR, R_STAIR_TIER, UP_ANGLE), 0.7),
    tier: new Path(ring(1.9, -1)),
    top: new Path(ring(0.8, 1)),
  };

  // Each group walks its character's own walk, one step per beat. The walk's clip is two steps
  // long, so it plays at clip length / two beats. The character is sized so its legs are about
  // 0.6 x the group's scale; that and the clip's own speed set the stride, and the number of
  // figures on the path is rounded so the stride divides the loop. The size is then nudged so the
  // stride matches exactly: a planted foot moves back at exactly the speed the body moves forward.
  const groups: Group[] = specs.map((s) => {
    const path = paths[s.name];
    const gait = opts.cast[s.name as keyof Cast].gait;
    const timeScale = gait.cycle / ((2 * BEAT) / s.rate);
    const want = (0.6 * s.scale) / gait.leg;
    const strideFor = (k: number) =>
      (gait.speed * k * timeScale * BEAT) / s.rate;
    const count = Math.max(3, Math.round(path.L / (s.gap * strideFor(want))));
    const stride = path.L / (count * s.gap);
    const modelScale = (stride * s.rate) / BEAT / (gait.speed * timeScale);
    return {
      ...s,
      count,
      path,
      stride,
      phase: 0,
      dir: 1 as const,
      modelScale,
      timeScale,
    };
  });

  // The flights: five treads of a fixed depth up to a short landing at the tier's edge. The
  // stair group's path runs out past the foot of each flight, so walkers take every step.
  const flights: Flight[] = [UP_ANGLE, UP_ANGLE + Math.PI].map((angle) => ({
    angle,
    top: TIER_R + 0.12,
    depth: TREAD,
  }));
  /** A smooth slope along each flight, for the body to ride on while the feet take the steps. */
  function rampAt(x: number, z: number) {
    for (const f of flights) {
      const u = x * Math.cos(f.angle) + z * Math.sin(f.angle);
      const v = -x * Math.sin(f.angle) + z * Math.cos(f.angle);
      const bottom = f.top + TREADS * f.depth;
      if (u <= 0 || Math.abs(v) > STAIR_W / 2 || u < f.top || u > bottom)
        continue;
      const h = (TIER_H * (bottom - u)) / (bottom - f.top);
      // sit half a riser low in the middle of the flight, so the feet only ever lift
      const inside = Math.min(1, Math.min(u - f.top, bottom - u) / 0.3);
      return h - 0.5 * RISE * inside;
    }
    return groundAt(x, z, flights);
  }

  // ---- Stage geometry ----

  const floorGeo = track(
    new THREE.CircleGeometry(FLOOR_R, 96).rotateX(-Math.PI / 2),
  );
  const floorMat = track(
    vinylMaterial(3.15, FLOOR_R - 0.25, C.vinyl, FLOOR_RINGS),
  );
  scene.add(new THREE.Mesh(floorGeo, floorMat));

  // the sides of the stage, turned from one profile each: a dark plinth, the wall, a brass lip
  const stageMat = track(
    new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap: ramp,
    }),
  );
  const brass = C.amber.clone().multiplyScalar(0.62);
  const plinth = new THREE.Color("#120d11");
  const wall = C.drum;
  const side = (r: number, y0: number, y1: number): P[] => [
    [r + 0.12, y0, plinth],
    [r + 0.12, y0 + 0.13, plinth],
    [r + 0.02, y0 + 0.15, wall],
    [r, y0 + 0.2, wall],
    [r, y1 - 0.13, wall],
    [r + 0.075, y1 - 0.1, brass],
    [r + 0.075, y1 - 0.025, brass],
    [r + 0.01, y1 + 0.004, brass],
    [r - 0.02, y1 + 0.006, brass],
  ];
  const floorSide = track(lathe(side(FLOOR_R, -0.42, 0), 120));
  const tierSide = track(lathe(side(TIER_R, 0, TIER_H), 80));
  const drumSide = track(lathe(side(DRUM_R, TIER_H, DRUM_H), 56));
  scene.add(
    new THREE.Mesh(floorSide, stageMat),
    new THREE.Mesh(tierSide, stageMat),
    new THREE.Mesh(drumSide, stageMat),
  );
  // a band of warm haze between the stage and the light columns, for depth
  const hazeGeo = track(
    new THREE.CylinderGeometry(10.8, 10.8, 5, 64, 1, true).translate(0, 2.5, 0),
  );
  const haze = new THREE.Mesh(
    hazeGeo,
    track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uColor: { value: new THREE.Color("#5a2418") } },
        vertexShader: /* glsl */ `
          varying float vY; varying float vFace;
          void main() {
            vY = uv.y;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vFace = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; varying float vY; varying float vFace;
          void main() {
            float a = pow(1.0 - vY, 2.0) * 0.55 * vFace;
            gl_FragColor = vec4(uColor * a, 1.0);
          }`,
      }),
    ),
  );
  scene.add(haze);

  // lit slots set into the tier's wall, between the plinth and the lip
  const SLOTS = 28;
  const slotGeo = track(new THREE.BoxGeometry(0.06, TIER_H - 0.5, 0.03));
  const slotMat = track(
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  );
  const slots = new THREE.InstancedMesh(slotGeo, slotMat, SLOTS);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let k = 0; k < SLOTS; k++) {
      const a = ((k + 0.5) / SLOTS) * Math.PI * 2;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2);
      m.compose(
        new THREE.Vector3(
          Math.cos(a) * TIER_R,
          TIER_H / 2 + 0.02,
          Math.sin(a) * TIER_R,
        ),
        q,
        new THREE.Vector3(1, 1, 1),
      );
      slots.setMatrixAt(k, m);
      slots.setColorAt(k, C.amber);
    }
  }
  scene.add(slots);

  const tierTopGeo = track(
    new THREE.RingGeometry(DRUM_R, TIER_R, 72, 1)
      .rotateX(-Math.PI / 2)
      .translate(0, TIER_H, 0),
  );
  const tierMat = track(
    vinylMaterial(DRUM_R + 0.1, TIER_R - 0.05, C.drumTop, 3),
  );
  scene.add(new THREE.Mesh(tierTopGeo, tierMat));

  const drumTopGeo = track(
    new THREE.CircleGeometry(DRUM_R, 48)
      .rotateX(-Math.PI / 2)
      .translate(0, DRUM_H, 0),
  );
  const drumMat = track(
    vinylMaterial(0.25, DRUM_R - 0.05, C.label.clone().multiplyScalar(0.55), 2),
  );
  scene.add(new THREE.Mesh(drumTopGeo, drumMat));

  // stairs, made from the tiers' parts: risers in the wall colour with lit slots, dark treads
  // with a dark red runner down the middle, brass nosings that light on the beat, and sloped
  // stringers either side with a dark plinth band and a brass rail
  const box = track(new THREE.BoxGeometry(1, 1, 1));
  const stepMesh = new THREE.InstancedMesh(
    box,
    track(toon(C.drum)),
    flights.length * (TREADS + 1),
  );
  const treadMesh = new THREE.InstancedMesh(
    box,
    track(toon(C.drumTop.clone().lerp(C.drum, 0.3))),
    flights.length * TREADS,
  );
  const stringerMesh = new THREE.InstancedMesh(
    box,
    track(toon(new THREE.Color(1, 1, 1))),
    flights.length * 4,
  );
  const runnerMesh = new THREE.InstancedMesh(
    box,
    track(toon(C.label.clone().multiplyScalar(0.3))),
    flights.length * TREADS * 2,
  );
  const riserSlots = new THREE.InstancedMesh(
    box,
    track(
      new THREE.MeshBasicMaterial({
        color: C.amber.clone().multiplyScalar(0.55),
        toneMapped: false,
      }),
    ),
    flights.length * TREADS * 2,
  );
  const noseMat = track(
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  );
  const noseMesh = new THREE.InstancedMesh(
    box,
    noseMat,
    flights.length * TREADS,
  );
  const railMesh = new THREE.InstancedMesh(
    box,
    track(
      new THREE.MeshBasicMaterial({
        color: C.amber.clone().multiplyScalar(1.1),
        toneMapped: false,
      }),
    ),
    flights.length * 2,
  );
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const qp = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const p = new THREE.Vector3();
    let i = 0;
    let n = 0;
    let st = 0;
    let rs = 0;
    for (const f of flights) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -f.angle);
      const ux = Math.cos(f.angle);
      const uz = Math.sin(f.angle);
      const lx = -uz; // lateral
      const lz = ux;
      const put = (
        mesh: THREE.InstancedMesh,
        idx: number,
        u: number,
        y: number,
        du: number,
        dy: number,
        w: number,
        lat = 0,
        rot = q,
      ) => {
        p.set(ux * u + lx * lat, y, uz * u + lz * lat);
        sc.set(du, dy, w);
        m.compose(p, rot, sc);
        mesh.setMatrixAt(idx, m);
      };
      put(
        stepMesh,
        i++,
        (TIER_R - 0.2 + f.top) / 2,
        (TIER_H - 0.04) / 2,
        f.top - TIER_R + 0.2,
        TIER_H - 0.04,
        STAIR_W,
      ); // landing
      for (let j = 0; j < TREADS; j++) {
        const u0 = f.top + j * f.depth;
        const h = (TREADS - j) * RISE;
        put(
          stepMesh,
          i++,
          u0 + f.depth / 2 - 0.02,
          (h - 0.04) / 2,
          f.depth - 0.04,
          h - 0.04,
          STAIR_W * 0.96,
        );
        put(
          treadMesh,
          n,
          u0 + f.depth / 2 + 0.01,
          h - 0.02,
          f.depth + 0.04,
          0.045,
          STAIR_W,
        );
        put(noseMesh, n, u0 + f.depth - 0.005, h - 0.012, 0.05, 0.03, STAIR_W);
        // the runner over the tread and down the riser below it
        put(
          runnerMesh,
          n * 2,
          u0 + f.depth / 2,
          h + 0.006,
          f.depth - 0.03,
          0.012,
          STAIR_W * 0.36,
        );
        put(
          runnerMesh,
          n * 2 + 1,
          u0 + f.depth + 0.012,
          h - RISE / 2 - 0.03,
          0.012,
          RISE - 0.06,
          STAIR_W * 0.36,
        );
        // two lit slots in the riser below, either side of the runner
        for (const sgn of [-1, 1]) {
          put(
            riserSlots,
            rs++,
            u0 + f.depth + 0.01,
            h - RISE / 2 - 0.03,
            0.012,
            RISE * 0.32,
            STAIR_W * 0.16,
            sgn * STAIR_W * 0.33,
          );
        }
        noseMesh.setColorAt(n, new THREE.Color(0, 0, 0));
        n++;
      }
      // stringers: from the floor at the foot of the flight up to the tier's lip
      const uBot = f.top + TREADS * f.depth + 0.08;
      const uTop = f.top - 0.05;
      const run = uBot - uTop;
      const rise = TIER_H;
      const len = Math.hypot(run, rise);
      qp.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.atan2(rise, run));
      const rot = q.clone().multiply(qp);
      const cu = (uBot + uTop) / 2;
      for (const sgn of [-1, 1]) {
        const lat = sgn * (STAIR_W / 2 + 0.05);
        put(
          stringerMesh,
          st * 2,
          cu,
          rise / 2 + 0.03,
          len,
          0.3,
          0.09,
          lat,
          rot,
        );
        // a darker plinth band along the stringer's foot, a little proud of it
        p.set(0, -0.12, 0).applyQuaternion(rot);
        put(
          stringerMesh,
          st * 2 + 1,
          cu + (p.x * ux + p.z * uz),
          rise / 2 + 0.03 + p.y,
          len,
          0.07,
          0.11,
          lat,
          rot,
        );
        // the brass rail rides on the stringer's top edge
        p.set(0, 0.17, 0).applyQuaternion(rot);
        put(
          railMesh,
          st,
          cu + (p.x * ux + p.z * uz),
          rise / 2 + 0.03 + p.y,
          len,
          0.045,
          0.05,
          lat,
          rot,
        );
        st++;
      }
    }
  }
  for (let k = 0; k < flights.length * 2; k++) {
    stringerMesh.setColorAt(k * 2, C.drum);
    stringerMesh.setColorAt(k * 2 + 1, plinth);
  }
  scene.add(
    stepMesh,
    treadMesh,
    stringerMesh,
    noseMesh,
    railMesh,
    runnerMesh,
    riserSlots,
  );

  // bulbs around the floor edge, the tier edge and the drum edge
  const bulbRings = [
    { r: FLOOR_R - 0.12, y: 0.03, n: 72 },
    { r: TIER_R - 0.08, y: TIER_H + 0.03, n: 40 },
    { r: DRUM_R - 0.07, y: DRUM_H + 0.03, n: 22 },
  ];
  const bulbCount = bulbRings.reduce((a, b) => a + b.n, 0);
  const bulbGeo = track(new THREE.SphereGeometry(0.055, 8, 6));
  const bulbMat = track(
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  );
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
  {
    const m = new THREE.Matrix4();
    let i = 0;
    for (const b of bulbRings) {
      for (let k = 0; k < b.n; k++) {
        const a = (k / b.n) * Math.PI * 2;
        m.makeTranslation(Math.cos(a) * b.r, b.y, Math.sin(a) * b.r);
        bulbs.setMatrixAt(i, m);
        bulbs.setColorAt(i, C.amber);
        i++;
      }
    }
  }
  scene.add(bulbs);

  // the ring of light columns around the stage, facing in: each column is a stack of cells
  // each cell is a round light, like a wall of glowing discs
  const cellGeo = track(new THREE.CircleGeometry(0.5, 28));
  const panelMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      fog: true,
    }),
  );
  const panels = new THREE.InstancedMesh(cellGeo, panelMat, PANELS * CELLS);
  const panelFrameMat = track(
    new THREE.MeshToonMaterial({ color: "#1a141a", gradientMap: ramp }),
  );
  const panelFrames = new THREE.InstancedMesh(box, panelFrameMat, PANELS * 2);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const w = 0.62 * 1.2; // housing just wider than its discs
    const cellH = 0.62;
    for (let k = 0; k < PANELS; k++) {
      const a = (k / PANELS) * Math.PI * 2;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a - Math.PI / 2);
      for (let c = 0; c < CELLS; c++) {
        p.set(
          Math.cos(a) * (PANEL_R - 0.005),
          0.55 + c * (cellH + 0.12),
          Math.sin(a) * (PANEL_R - 0.005),
        );
        m.compose(p, q, new THREE.Vector3(cellH, cellH, 1));
        panels.setMatrixAt(k * CELLS + c, m);
        panels.setColorAt(k * CELLS + c, C.amber);
      }
      // a housing behind the cells, and a cap on top of it
      const top = 0.55 + (CELLS - 1) * (cellH + 0.12);
      p.set(
        Math.cos(a) * (PANEL_R + 0.24),
        (top + cellH / 2 + 0.25) / 2,
        Math.sin(a) * (PANEL_R + 0.24),
      );
      m.compose(
        p,
        q,
        new THREE.Vector3(w * 1.16, top + cellH / 2 + 0.25, 0.45),
      );
      panelFrames.setMatrixAt(k * 2, m);
      p.set(
        Math.cos(a) * (PANEL_R + 0.18),
        top + cellH / 2 + 0.32,
        Math.sin(a) * (PANEL_R + 0.18),
      );
      m.compose(p, q, new THREE.Vector3(w * 1.3, 0.16, 0.7));
      panelFrames.setMatrixAt(k * 2 + 1, m);
    }
  }
  scene.add(panelFrames, panels);
  // the columns on the camera's side of the ring would stand between it and the stage, so they
  // are left out of each frame, the way a set is cut away for the camera
  const columnMatrices = {
    cells: Float32Array.from(panels.instanceMatrix.array),
    frames: Float32Array.from(panelFrames.instanceMatrix.array),
  };
  function cutAway() {
    const ac = Math.atan2(camera.position.z, camera.position.x);
    const cells = panels.instanceMatrix.array as Float32Array;
    const frames = panelFrames.instanceMatrix.array as Float32Array;
    for (let k = 0; k < PANELS; k++) {
      const a = (k / PANELS) * Math.PI * 2;
      const hide = Math.cos(a - ac) > Math.cos((72 * Math.PI) / 180);
      for (let c = 0; c < CELLS; c++) {
        const o = (k * CELLS + c) * 16;
        for (let e = 0; e < 16; e++)
          cells[o + e] = hide ? 0 : columnMatrices.cells[o + e];
      }
      for (let f = 0; f < 2; f++) {
        const o = (k * 2 + f) * 16;
        for (let e = 0; e < 16; e++)
          frames[o + e] = hide ? 0 : columnMatrices.frames[o + e];
      }
    }
    panels.instanceMatrix.needsUpdate = true;
    panelFrames.instanceMatrix.needsUpdate = true;
  }

  // the far city and the sky: a cylinder painted in its shader, so it costs one draw call.
  // Towers of hashed heights with a few lit windows, a warm haze along the horizon, black above.
  const skyGeo = track(
    new THREE.CylinderGeometry(34, 34, 40, 96, 1, true).translate(0, 14, 0),
  );
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uHaze: { value: new THREE.Color("#3a1310") },
        uTop: { value: C.sky.clone() },
        uTower: { value: new THREE.Color("#0b090d") },
        uWin: { value: C.amber.clone() },
        uPulse: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vP;
        void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uHaze; uniform vec3 uTop; uniform vec3 uTower; uniform vec3 uWin; uniform float uPulse;
        varying vec3 vP;
        float hash(float n) { return fract(sin(n) * 43758.5453); }
        void main() {
          float a = atan(vP.z, vP.x) / 6.28318 + 0.5;
          float y = vP.y;
          // sky: haze near the horizon, falling to black
          float k = clamp((y - 0.0) / 16.0, 0.0, 1.0);
          vec3 col = mix(uHaze * (1.0 + 0.25 * uPulse), uTop, pow(k, 0.55));
          // two rows of towers, far and near, each a run of blocks with hashed heights
          for (int layer = 0; layer < 2; layer++) {
            float fl = float(layer);
            float cols = 70.0 + fl * 50.0;
            float id = floor(a * cols);
            float h = mix(3.0, 11.0 - fl * 4.0, pow(hash(id * 1.7 + fl * 13.0), 2.0));
            if (hash(id + 3.1 + fl) < 0.12) h += 6.0 - fl * 2.0;
            if (y < h) {
              vec3 tower = mix(uTower, uHaze * 0.35, 0.55 - fl * 0.45);
              col = tower;
              // windows: a grid inside the tower, a few lit
              vec2 cell = vec2(fract(a * cols) * 6.0, y * 1.6);
              vec2 cid = floor(cell);
              vec2 cf = fract(cell);
              float lit = step(0.86, hash(cid.x * 7.0 + cid.y * 131.0 + id * 17.0 + fl * 5.0));
              float win = step(0.25, cf.x) * step(cf.x, 0.75) * step(0.3, cf.y) * step(cf.y, 0.7);
              col += uWin * lit * win * (0.22 - fl * 0.08);
            }
          }
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -1;
  scene.add(sky);
  scene.background = null;

  // stage beams from a rig above: additive cones that sway and flash on the beat
  const BEAMS = 6;
  const beamGeo = track(
    new THREE.CylinderGeometry(0.05, 1.3, 13, 48, 1, true).translate(
      0,
      -6.5,
      0,
    ),
  );
  const canGeo = track(
    new THREE.CylinderGeometry(0.26, 0.34, 0.7, 14).translate(0, 0.2, 0),
  );
  const canMat = track(
    new THREE.MeshToonMaterial({ color: "#2a2228", gradientMap: ramp }),
  );
  const lensGeo = track(
    new THREE.CircleGeometry(0.3, 16)
      .rotateX(Math.PI / 2)
      .translate(0, -0.16, 0),
  );
  const lensMat = track(
    new THREE.MeshBasicMaterial({
      color: C.paper.clone().multiplyScalar(1.6),
      toneMapped: false,
    }),
  );
  // a ring truss over the stage that holds the lamps
  const truss = new THREE.Mesh(
    track(
      new THREE.TorusGeometry(5.5, 0.09, 6, 64)
        .rotateX(Math.PI / 2)
        .translate(0, 13.9, 0),
    ),
    canMat,
  );
  const truss2 = new THREE.Mesh(
    track(
      new THREE.TorusGeometry(5.5, 0.06, 6, 64)
        .rotateX(Math.PI / 2)
        .translate(0, 14.35, 0),
    ),
    canMat,
  );
  scene.add(truss, truss2);
  const beamMats: THREE.ShaderMaterial[] = [];
  const beams: THREE.Mesh[] = [];
  for (let b = 0; b < BEAMS; b++) {
    // a soft shaft: brightest at the rig, fading down its length and towards its silhouette
    const mat = track(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: (b % 2 ? C.amber : C.paper).clone() },
          opacity: { value: 0 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          varying float vFace; varying float vAlong; varying float vWorldY;
          void main() {
            vWorldY = (modelMatrix * vec4(position, 1.0)).y;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec3 n = normalize(normalMatrix * normal);
            vFace = abs(dot(n, normalize(-mv.xyz)));
            vAlong = uv.y;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform float opacity;
          varying float vFace; varying float vAlong; varying float vWorldY;
          void main() {
            // soft at the edges, and gone before the shaft reaches the stage, so it never cuts
            // a hard line where it meets the floor or the tiers
            float a = opacity * pow(vFace, 3.0) * mix(0.05, 1.0, pow(vAlong, 1.4));
            a *= smoothstep(2.4, 5.5, vWorldY);
            gl_FragColor = vec4(uColor * a, 1.0);
          }`,
      }),
    );
    beamMats.push(mat);
    const mesh = new THREE.Mesh(beamGeo, mat);
    const a = (b / BEAMS) * Math.PI * 2;
    mesh.position.set(Math.cos(a) * 5.5, 13.5, Math.sin(a) * 5.5);
    scene.add(mesh);
    beams.push(mesh);
    // the lamp the beam comes from, turning with it
    const can = new THREE.Mesh(canGeo, canMat);
    const lens = new THREE.Mesh(lensGeo, lensMat);
    mesh.add(can, lens);
  }

  // a dark ground plane beyond the stage, so the floor edge has something to sit on
  const groundGeo = track(
    new THREE.CircleGeometry(40, 48)
      .rotateX(-Math.PI / 2)
      .translate(0, -0.35, 0),
  );
  scene.add(
    new THREE.Mesh(
      groundGeo,
      track(new THREE.MeshBasicMaterial({ color: "#0b0a0e" })),
    ),
  );

  // ---- Figures ----

  type Rig = {
    g: Group;
    t: Template;
    figures: Figure[];
    shadow: THREE.InstancedMesh;
  };

  const shadowGeo = track(
    new THREE.CircleGeometry(0.32, 16).rotateX(-Math.PI / 2),
  );
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  // one toon material for every figure: the costume colours are painted into the geometry
  const figureMat = track(
    new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap: ramp,
    }),
  );
  const figureLine = track(outlineMaterial(0.012));

  const rigs: Rig[] = groups.map((g) => {
    const t = prepare(
      opts.cast[g.name as keyof Cast],
      (name, original) => g.palette[name] ?? original,
      figureMat,
      figureLine,
      g.modelScale,
    );
    const figures: Figure[] = [];
    for (let i = 0; i < g.count; i++) {
      const f = new Figure(t);
      scene.add(f.root);
      figures.push(f);
    }
    const shadow = new THREE.InstancedMesh(shadowGeo, shadowMat, g.count);
    shadow.frustumCulled = false;
    scene.add(shadow);
    return { g, t, figures, shadow };
  });

  // ---- Pose maths ----

  const P = { x: 0, z: 0, tx: 0, tz: 0 };
  const Q = { x: 0, z: 0, tx: 0, tz: 0 };
  const v = {
    hip: new THREE.Vector3(),
    knee: new THREE.Vector3(),
    ankle: new THREE.Vector3(),
    fwd: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(0, 1, 0),
    pelvis: new THREE.Vector3(),
    neck: new THREE.Vector3(),
    tmp: new THREE.Vector3(),
    tmp2: new THREE.Vector3(),
    shoulder: new THREE.Vector3(),
    elbow: new THREE.Vector3(),
    hand: new THREE.Vector3(),
    tUp: new THREE.Vector3(),
    tFwd: new THREE.Vector3(),
    tRight: new THREE.Vector3(),
    left: new THREE.Vector3(),
    lAnkle: new THREE.Vector3(),
    rAnkle: new THREE.Vector3(),
  };
  const M = new THREE.Matrix4();
  const smooth = (x: number) => x * x * (3 - 2 * x);

  const STANCE = 1.1; // in strides of body travel, out of a 2-stride cycle
  const LAND_AHEAD = 0.55; // a foot lands this many strides ahead of the body

  let clampedBy = 0; // the furthest a foot was pulled off its plant this frame, for checks
  function twoBone(
    hip: THREE.Vector3,
    target: THREE.Vector3,
    a: number,
    b: number,
    bend: THREE.Vector3,
    out: THREE.Vector3,
  ) {
    const dir = v.tmp.subVectors(target, hip);
    let D = dir.length();
    const max = (a + b) * 0.999;
    if (D > max) {
      clampedBy = Math.max(clampedBy, D - max);
      dir.multiplyScalar(max / D);
      target.copy(hip).add(dir);
      D = max;
    }
    dir.normalize();
    const x = (a * a - b * b + D * D) / (2 * D);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    // bend direction made perpendicular to the limb
    const bp = v.tmp2
      .copy(bend)
      .addScaledVector(dir, -bend.dot(dir))
      .normalize();
    out.copy(hip).addScaledVector(dir, x).addScaledVector(bp, h);
  }

  const limb = {
    x: new THREE.Vector3(),
    y: new THREE.Vector3(),
    z: new THREE.Vector3(),
  };
  function setLimb(
    mesh: THREE.InstancedMesh,
    i: number,
    from: THREE.Vector3,
    to: THREE.Vector3,
    front: THREE.Vector3,
  ) {
    // the limb hangs down its local -Y; its local +Z faces the figure's front, so paint on the
    // front of a limb (the bones) stays on the front
    const y = limb.y.subVectors(from, to).normalize();
    const z = limb.z.copy(front).addScaledVector(y, -front.dot(y));
    if (z.lengthSq() < 0.04) z.set(0, 1, 0).addScaledVector(y, -y.y);
    z.normalize();
    limb.x.crossVectors(y, z);
    M.makeBasis(limb.x, y, z);
    M.setPosition(from);
    mesh.setMatrixAt(i, M);
  }

  function setBasis(
    mesh: THREE.InstancedMesh,
    i: number,
    pos: THREE.Vector3,
    right: THREE.Vector3,
    up: THREE.Vector3,
    fwd: THREE.Vector3,
  ) {
    M.makeBasis(right, up, fwd);
    M.setPosition(pos);
    mesh.setMatrixAt(i, M);
  }

  const footTmp = new THREE.Vector3();

  function poseRig(rig: Rig, t: number) {
    const g = rig.g;
    const tp = rig.t;
    const gait = tp.gait;
    const S = g.stride;
    const tb = t / BEAT; // beats into the loop
    const stage = Math.floor(tb / 32) % 4;
    const inStage = tb - stage * 32;
    const move = g.moves[stage];
    const prev = g.moves[(stage + 3) % 4];
    // beats walked so far this loop: the group only moves along its path while it walks
    let walked = 0;
    for (let k = 0; k < stage; k++) if (g.moves[k] === "walk") walked += 32;
    if (move === "walk") walked += inStage;
    const frac = (x: number) => ((x % 1) + 1) % 1;
    // walk: two steps a cycle, the left foot landing on the beat; clap: four claps; jump: two beats
    const timeOf = (m: Move) => {
      const cl = tp.clips[m]?.duration ?? gait.cycle;
      const on = tp.onBeat[m] ?? 0;
      const beats = m === "walk" ? walked * g.rate : tb;
      return (on + frac(beats / MOVES[m].beats) * cl) % cl;
    };
    // a new move fades in over the first half beat of its stage
    const blend = prev === move ? 1 : Math.min(1, inStage / 0.5);
    const moves: [Move, number, number][] = [[move, timeOf(move), blend]];
    if (blend < 1) moves.push([prev, timeOf(prev), 1 - blend]);

    for (let i = 0; i < g.count; i++) {
      const fig = rig.figures[i];
      const d = walked * g.rate * S + i * g.gap * S + g.phase;
      g.path.at(d, P);
      // walking, a figure faces along its path; stopped, it turns to face out (or in)
      const along = Math.atan2(P.tx, P.tz);
      const outward = Math.atan2(P.x * g.facing, P.z * g.facing);
      const yawOf = (m: Move) => (m === "walk" ? along : outward);
      let yaw = yawOf(move);
      if (prev !== move && inStage < 1) {
        const a = yawOf(prev);
        const dy = Math.atan2(Math.sin(yaw - a), Math.cos(yaw - a));
        yaw = a + dy * inStage;
      }
      const onStairs = g.name === "stairs";
      const y = onStairs ? rampAt(P.x, P.z) : groundAt(P.x, P.z, flights);
      fig.pose(P.x, y, P.z, yaw, moves);
      if (onStairs) {
        for (let side = 0; side < 2; side++) {
          fig.footAt(side, footTmp);
          fig.liftFoot(
            side,
            Math.max(0, groundAt(footTmp.x, footTmp.z, flights) - y),
          );
        }
      }
      M.makeTranslation(P.x, y + 0.012, P.z);
      rig.shadow.setMatrixAt(i, M);
    }
    rig.shadow.instanceMatrix.needsUpdate = true;
  }

  // ---- Light program --------------------------------------------------------------------------
  //
  // Four 8-bar stages over the 32-bar loop, each building on the beat:
  //   bars 0-7   groove: one floor ring lit per beat, walking outwards; bulbs glow steady
  //   bars 8-15  build:  one panel turns on per beat, going round; rings pulse on the downbeat
  //   bars 16-23 full:   each column jumps to its own height on every beat, bulbs chase in eighths
  //   bars 24-31 drop:   panels turn off one per beat, rings walk back inwards

  type Levels = { accent: number };
  const col = new THREE.Color();
  const redColumn = C.red.clone().multiplyScalar(0.62);
  // each 8-bar stage has its own light colour: amber in the groove, blue as it builds, every
  // colour at full, red as it drops. Blue against amber and red stays apart for red-green blindness.
  const lightBlue = new THREE.Color("#3f6dff");
  const stageLight = [C.amber, lightBlue, C.paper, C.red];
  const fullColours = [lightBlue, C.amber, redColumn, C.paper];
  const PANEL_PER_BEAT = PANELS / 32; // one column per beat over an 8-bar stage

  function lights(t: number): Levels {
    const beats = t / BEAT;
    const beat = Math.floor(beats);
    const ph = beats - beat;
    const bar = Math.floor(beat / 4) % 32;
    const stage = Math.floor(bar / 8);
    const inStage = beat - stage * 32; // beats into this stage
    const hit = Math.exp(-ph * 4); // a pulse that falls away over the beat
    const levels = floorMat.uniforms.uLevels.value as number[];
    for (let k = 0; k < FLOOR_RINGS; k++) {
      let l = 0.05;
      if (stage === 0) {
        const lit = beat % FLOOR_RINGS;
        const dk = (lit - k + FLOOR_RINGS) % FLOOR_RINGS;
        l =
          dk === 0
            ? 0.25 + 0.75 * hit
            : dk === 1
              ? 0.3
              : dk === 2
                ? 0.12
                : 0.04;
      } else if (stage === 1) {
        l =
          0.04 +
          (beat % 4 === 0 ? 0.55 * hit : 0.12 * hit) * (k % 2 === 0 ? 1 : 0.5);
      } else if (stage === 2) {
        l = 0.05 + 0.75 * hit * ((k + beat) % 3 === 0 ? 1 : 0.12);
      } else {
        const lit = FLOOR_RINGS - 1 - (beat % FLOOR_RINGS);
        const dk = (k - lit + FLOOR_RINGS) % FLOOR_RINGS;
        l =
          dk === 0
            ? 0.25 + 0.75 * hit
            : dk === 1
              ? 0.3
              : dk === 2
                ? 0.12
                : 0.04;
      }
      levels[k] = l;
    }
    const tl = tierMat.uniforms.uLevels.value as number[];
    const backbeat = beat % 2 === 1;
    for (let k = 0; k < tl.length; k++)
      tl[k] = 0.15 + (stage >= 1 && backbeat ? 0.85 * hit : 0.1 * hit);
    const dl = drumMat.uniforms.uLevels.value as number[];
    for (let k = 0; k < dl.length; k++)
      dl[k] = 0.2 + 0.6 * hit * (k === beat % 2 ? 1 : 0.3);
    for (let k = 0; k < SLOTS; k++) {
      const on =
        stage === 2
          ? (k + beat) % 4 === 0
          : stage === 1
            ? k % 2 === beat % 2
            : k % 7 === beat % 7;
      col.copy(stageLight[stage]).multiplyScalar(on ? 0.4 + 1.4 * hit : 0.12);
      slots.setColorAt(k, col);
    }
    slots.instanceColor!.needsUpdate = true;
    floorMat.uniforms.uLight.value.copy(
      stage === 2 ? (bar % 2 ? C.paper : lightBlue) : stageLight[stage],
    );

    // panels: columns of cells, lit from the bottom up like meters
    for (let k = 0; k < PANELS; k++) {
      let height = 0; // cells lit in this column, fractional for the top cell
      let gain = 0.55;
      if (stage === 0) {
        height = beat % 4 === 0 ? 1 * hit : 0;
        gain = 0.35;
      } else if (stage === 1) {
        // one column per beat comes up, going round the ring; lit columns breathe on the bar
        const on = inStage * PANEL_PER_BEAT;
        if (k < on) height = 3 + (beat % 4 === 0 ? 2 * hit : 0);
        else if (k < on + PANEL_PER_BEAT) height = CELLS * Math.min(1, ph * 3);
        gain = 0.6;
      } else if (stage === 2) {
        // meters: each column jumps to its own height on every beat and falls back
        const seed = Math.sin((beat * 31 + k * 17) * 12.9898) * 43758.5453;
        const peak = 2 + Math.floor((seed - Math.floor(seed)) * (CELLS - 1));
        height = 1 + (peak - 1) * hit;
        gain = 0.8;
      } else {
        // one column per beat drops out, going round the ring
        const off = inStage * PANEL_PER_BEAT;
        if (k >= off + PANEL_PER_BEAT) height = 3;
        else if (k >= off) height = 3 * (1 - Math.min(1, ph * 2));
        gain = 0.55;
      }
      // amber and red columns differ in brightness too, so they stay apart for red-green blindness
      const c =
        stage === 2
          ? fullColours[k % 4]
          : stage === 1
            ? k % 2 === 0
              ? lightBlue
              : C.paper
            : stage === 3
              ? k % 2 === 0
                ? C.red
                : C.amber
              : k % 2 === 0
                ? C.amber
                : redColumn;
      for (let cell = 0; cell < CELLS; cell++) {
        const lit = Math.max(0, Math.min(1, height - cell));
        const topCell = cell === Math.ceil(height) - 1 && stage === 2;
        col
          .copy(topCell ? C.paper : c)
          .multiplyScalar(0.03 + lit * gain * (topCell ? 1.6 : 1));
        panels.setColorAt(k * CELLS + cell, col);
      }
    }
    panels.instanceColor!.needsUpdate = true;

    // bulbs
    let i = 0;
    const eighth = Math.floor(beats * 2);
    for (let r = 0; r < bulbRings.length; r++) {
      const b = bulbRings[r];
      for (let k = 0; k < b.n; k++) {
        let l = 0.7;
        if (stage === 2) l = k % 4 === eighth % 4 ? 2.4 : 0.35;
        else if (stage === 1 && r === 0)
          l = k % 2 === beat % 2 ? 1.6 * hit + 0.5 : 0.5;
        else if (stage === 3 && r > 0) l = 0.5 + 1.2 * hit;
        else if (r === 1 && backbeat) l = 0.6 + 1.4 * hit;
        // a dim bulb glows warm amber, never grey; a hot one goes towards white
        col
          .copy(
            stage === 1 && k % 2 === 0
              ? lightBlue
              : stage === 3 && k % 2
                ? C.red
                : C.amber,
          )
          .lerp(C.paper, Math.min(1, Math.max(0, l - 1) * 0.6))
          .multiplyScalar(Math.max(0.45, l));
        bulbs.setColorAt(i++, col);
      }
    }
    bulbs.instanceColor!.needsUpdate = true;

    // stair nosings light the stairs one tread per beat, bottom to top
    let n = 0;
    for (let f = 0; f < flights.length; f++) {
      for (let j = 0; j < TREADS; j++) {
        const step = TREADS - 1 - (beat % TREADS); // bottom (j = 4) first
        const on = f === 0 ? j === step : j === TREADS - 1 - step;
        // brass at rest, lit amber when its beat comes
        if (on) col.copy(C.amber).multiplyScalar(0.7 + 1.5 * hit);
        else col.copy(brass).multiplyScalar(0.75);
        noseMesh.setColorAt(n++, col);
      }
    }
    noseMesh.instanceColor!.needsUpdate = true;

    // beams: off in the groove, two by two in the build, all of them in the full stage
    for (let b = 0; b < BEAMS; b++) {
      const a = (b / BEAMS) * Math.PI * 2 + (t / LOOP) * Math.PI * 4; // two turns a loop
      beams[b].rotation.set(0, 0, 0);
      beams[b].lookAt(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2);
      beams[b].rotateX(-Math.PI / 2);
      let o = 0;
      if (stage === 1)
        o = b < Math.floor(inStage / 8) * 2 + 2 ? 0.05 + 0.05 * hit : 0;
      else if (stage === 2)
        o = 0.06 + 0.1 * hit * (b % 2 === beat % 2 ? 1 : 0.3);
      else if (stage === 3)
        o = b < BEAMS - Math.floor(inStage / 8) * 2 ? 0.05 : 0;
      beamMats[b].uniforms.opacity.value = o * 4.5;
    }
    skyMat.uniforms.uPulse.value = stage === 2 ? hit : 0;

    return { accent: stage === 2 ? hit : stage === 1 ? 0.4 * hit : 0.15 * hit };
  }

  // ---- Camera ---------------------------------------------------------------------------------
  //
  // One slow turn around the stage per loop, rising from a low view at the floor to a high
  // three-quarter view and back down.

  let aspect = 16 / 9;
  const size = { w: 1, h: 1 };
  const target = new THREE.Vector3();
  function placeCamera(t: number) {
    if (opts.view) {
      camera.position.set(...opts.view.from);
      camera.lookAt(...opts.view.to);
      return;
    }
    const u = t / LOOP;
    const a = -Math.PI * 0.5 + 2 * Math.PI * u * -1 + 0.35;
    const lift = 0.5 - 0.5 * Math.cos(2 * Math.PI * u); // 0 at the loop's start, 1 halfway
    // a narrower frame crops the floor's sides rather than backing away from the figures
    const fit = Math.min(1.05, Math.max(1, (16 / 9 / aspect) ** 0.85));
    const dist = (16.8 + 1.6 * lift) * fit;
    const h = 3.4 + 5.6 * lift;
    camera.position.set(Math.cos(a) * dist, h, Math.sin(a) * dist);
    target.set(0, 1.45 - 0.75 * lift, 0);
    camera.lookAt(target);
  }

  // ---- Post -----------------------------------------------------------------------------------

  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: 0,
  });
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new BloomEffect({
    luminanceThreshold: 0.75,
    luminanceSmoothing: 0.2,
    intensity: 1.35,
    mipmapBlur: true,
    radius: 0.7,
    resolutionScale: opts.small ? 0.5 : 0.75,
  });
  const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.62 });
  // a fine grain over the frame, so flat surfaces read as painted rather than plastic
  const grain = new NoiseEffect({
    blendFunction: BlendFunction.OVERLAY,
    premultiply: false,
  });
  grain.blendMode.opacity.value = 0.07;
  composer.addPass(new EffectPass(camera, bloom, vignette, grain));
  // edges are smoothed with SMAA rather than a multisampled buffer: a multisampled half-float
  // buffer drew a black frame through the bloom on an NVIDIA card (ANGLE on Vulkan)
  if (!opts.small)
    composer.addPass(
      new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM })),
    );

  return {
    render(t: number) {
      const lt = ((t % LOOP) + LOOP) % LOOP;
      renderer.info.reset();
      clampedBy = 0;
      const lv = lights(lt);
      for (const r of rigs) poseRig(r, lt);
      void lv;
      placeCamera(lt);
      cutAway();
      composer.render();
    },
    lower() {
      renderer.setPixelRatio(1);
      bloom.resolution.scale = 0.35;
      composer.setSize(size.w, size.h, false);
    },
    resize(w: number, h: number) {
      size.w = w;
      size.h = h;
      aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      composer.setSize(w, h, false);
    },
    /** For checks: the feet of the first figure in each group after the last render, each as
     * [x, y, z, height of the surface under it]. */
    feet() {
      return rigs.map((r) => [
        r.g.name,
        ...[0, 1].map((side) => {
          const f = r.figures[0].footAt(side, new THREE.Vector3());
          return [f.x, f.y, f.z, groundAt(f.x, f.z, flights)].map((n) => +n.toFixed(4));
        }),
      ]);
    },
    stats() {
      return {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        clampedBy,
      };
    },
    dispose() {
      composer.dispose();
      for (const d of disposables) d.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      renderer.dispose();
    },
  };
}
