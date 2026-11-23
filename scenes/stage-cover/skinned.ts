// The figures: artist-made rigged characters (Quaternius's "Animated Men" and "Animated Women",
// CC0) walking with their own artist-made walk cycle. The cycle is retimed so every step lands on
// the beat, and each character is sized so the cycle's stride matches how fast it moves along its
// path, so its planted feet don't slide. On the stairs the feet are lifted onto the treads with a
// small two-bone IK correction on top of the walk.
//
// Each model's parts (shirt, trousers, skin, hair...) are merged into one skinned mesh with the
// costume colours painted in as vertex colours, so a figure costs one draw call plus its outline.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

export type CastName = "outer" | "stairs" | "tier" | "top";
export const CAST_FILES: Record<CastName, string> = {
  outer: "man-suit.glb",
  stairs: "man-long-sleeves.glb",
  tier: "woman-a.glb",
  top: "woman-d.glb",
};

/** A character's walk, measured at scale 1. */
export type Gait = {
  /** Body speed while a foot is planted, in model units per second of the clip. */
  speed: number;
  /** Length of the clip: one full cycle, two steps. */
  cycle: number;
  /** Clip time at which the left foot comes down. */
  strike: number;
  /** Hip to ankle at rest, in model units. */
  leg: number;
  /** Whether the clip moves the body forward itself (then it is cancelled). */
  rootMotion: boolean;
};
export type Move = "walk" | "clap" | "jump";
/** Each move's clip, and where in it the beat falls and how many beats it spans. */
export const MOVES: Record<Move, { re: RegExp; beats: number }> = {
  walk: { re: /_Walk$/, beats: 2 }, // two steps
  clap: { re: /_Clapping$/, beats: 4 }, // four claps
  jump: { re: /_Jump$/, beats: 2 }, // one jump, landing on the beat
};
export type Actor = {
  scene: THREE.Object3D;
  clips: Partial<Record<Move, THREE.AnimationClip>>;
  /** Clip time that falls on the beat: the left foot landing, the first clap, the landing. */
  onBeat: Partial<Record<Move, number>>;
  gait: Gait;
};
export type Cast = Record<CastName, Actor>;

// three.js strips dots from node names ("UpperLeg.L" becomes "UpperLegL")
const B = {
  body: "Body",
  hips: "Hips",
  upLeg: ["UpperLegL", "UpperLegR"],
  lowLeg: ["LowerLegL", "LowerLegR"],
  legEnd: ["LowerLegL_end", "LowerLegR_end"],
  foot: ["FootL", "FootR"],
  upArm: ["UpperArmL", "UpperArmR"],
  lowArm: ["LowerArmL", "LowerArmR"],
  palm: ["PalmL", "PalmR"],
} as const;

const bone = (root: THREE.Object3D, name: string) => {
  const b = root.getObjectByName(name);
  if (!b) throw new Error(`stage: the character has no bone ${name}`);
  return b;
};

/** Load the four characters and measure their walks, before the scene is built. */
export async function loadCast(base: string): Promise<Cast> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const names = Object.keys(CAST_FILES) as CastName[];
  const actors = await Promise.all(
    names.map(async (n) => {
      const g = await loader.loadAsync(base + CAST_FILES[n]);
      const clips: Actor["clips"] = {};
      for (const m of Object.keys(MOVES) as Move[]) {
        const c = g.animations.find((a) => MOVES[m].re.test(a.name));
        if (c) clips[m] = c;
      }
      if (!clips.walk) throw new Error(`stage: ${CAST_FILES[n]} has no walk`);
      const gait = measure(g.scene, clips.walk);
      const onBeat: Actor["onBeat"] = { walk: gait.strike };
      if (clips.clap) onBeat.clap = firstClap(g.scene, clips.clap);
      if (clips.jump) onBeat.jump = landing(g.scene, clips.jump);
      return { scene: g.scene, clips, onBeat, gait };
    }),
  );
  return Object.fromEntries(
    names.map((n, i) => [n, actors[i]]),
  ) as unknown as Cast;
}

function sample(
  scene: THREE.Object3D,
  clip: THREE.AnimationClip,
  f: () => number,
  n = 120,
) {
  const mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    mixer.setTime((clip.duration * k) / n);
    scene.updateMatrixWorld(true);
    out.push(f());
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);
  return out;
}

/** The clip time of the first clap: where the palms are closest in the first quarter. */
function firstClap(scene: THREE.Object3D, clip: THREE.AnimationClip) {
  const pl = bone(scene, B.palm[0]);
  const pr = bone(scene, B.palm[1]);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const d = sample(scene, clip, () =>
    pl.getWorldPosition(a).distanceTo(pr.getWorldPosition(b)),
  );
  let best = 0;
  for (let k = 1; k < d.length / 3; k++) if (d[k] < d[best]) best = k;
  return (clip.duration * best) / d.length;
}

/** The clip time a jump lands: the feet back on the ground after their highest point. */
function landing(scene: THREE.Object3D, clip: THREE.AnimationClip) {
  const foot = bone(scene, B.foot[0]);
  const a = new THREE.Vector3();
  const y = sample(scene, clip, () => foot.getWorldPosition(a).y);
  const lo = Math.min(...y);
  let top = 0;
  for (let k = 0; k < y.length; k++) if (y[k] > y[top]) top = k;
  for (let k = top; k < y.length; k++)
    if (y[k] < lo + 0.01) return (clip.duration * k) / y.length;
  return 0;
}

/** Sample the walk to find its speed and when the left foot lands. */
function measure(scene: THREE.Object3D, clip: THREE.AnimationClip): Gait {
  scene.updateMatrixWorld(true);
  const w = (name: string) =>
    bone(scene, name).getWorldPosition(new THREE.Vector3());
  const leg =
    w(B.upLeg[0]).distanceTo(w(B.lowLeg[0])) +
    w(B.lowLeg[0]).distanceTo(w(B.legEnd[0]));
  const mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const N = 96;
  const foot: THREE.Vector3[] = [];
  const hips: THREE.Vector3[] = [];
  for (let k = 0; k < N; k++) {
    mixer.setTime((clip.duration * k) / N);
    scene.updateMatrixWorld(true);
    foot.push(w(B.foot[0]));
    hips.push(w(B.hips));
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);
  const dt = clip.duration / N;
  const rootMotion = Math.abs(hips[N - 1].z - hips[0].z) > 0.2 * leg;
  // a planted foot is near its lowest; while planted it moves back past the body at body speed
  const ys = foot.map((p) => p.y);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const planted = (k: number) => foot[k].y < lo + 0.12 * (hi - lo);
  let sum = 0;
  let n = 0;
  for (let k = 0; k < N; k++) {
    const b = (k + 1) % N;
    if (!planted(k) || !planted(b)) continue;
    const rel = (i: number) => foot[i].z - (rootMotion ? hips[i].z : 0);
    sum += -(rel(b) - rel(k)) / dt;
    n++;
  }
  const speed = rootMotion
    ? Math.abs(hips[N - 1].z - hips[0].z) / clip.duration
    : n
      ? sum / n
      : 1;
  // the left foot comes down where it turns from not planted to planted
  let strike = 0;
  for (let k = 0; k < N; k++) {
    if (planted(k) && !planted((k - 1 + N) % N)) {
      strike = k * dt;
      break;
    }
  }
  return {
    speed: Math.abs(speed),
    cycle: clip.duration,
    strike,
    leg,
    rootMotion,
  };
}

export type Template = {
  root: THREE.Object3D;
  clips: Partial<Record<Move, THREE.AnimationClip>>;
  onBeat: Partial<Record<Move, number>>;
  gait: Gait;
  scale: number;
  thigh: number;
  shin: number;
  upperArm: number;
  foreArm: number;
};

/** Merge a character's parts into one skinned mesh with its colours painted in. */
export function prepare(
  actor: Actor,
  recolor: (material: string, original: THREE.Color) => THREE.Color,
  material: THREE.Material,
  outline: THREE.Material,
  scale: number,
): Template {
  const scene = actor.scene;
  const parts: THREE.SkinnedMesh[] = [];
  scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh)
      parts.push(o as THREE.SkinnedMesh);
  });
  if (!parts.length)
    throw new Error("stage: the character has no skinned mesh");
  const geos = parts.map((p) => {
    const g = p.geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (!["position", "normal", "skinIndex", "skinWeight"].includes(name))
        g.deleteAttribute(name);
    }
    // dequantize, so every part has the same attribute types to merge
    const floats = (name: string, size: number) => {
      const a = g.getAttribute(name) as THREE.BufferAttribute;
      const f = new Float32Array(a.count * size);
      for (let k = 0; k < a.count; k++)
        for (let c = 0; c < size; c++) f[k * size + c] = a.getComponent(k, c);
      g.setAttribute(name, new THREE.BufferAttribute(f, size));
    };
    floats("position", 3);
    floats("normal", 3);
    floats("skinWeight", 4);
    {
      const j = g.getAttribute("skinIndex") as THREE.BufferAttribute;
      const u = new Uint16Array(j.count * 4);
      for (let k = 0; k < j.count; k++)
        for (let c = 0; c < 4; c++) u[k * 4 + c] = j.getComponent(k, c);
      g.setAttribute("skinIndex", new THREE.BufferAttribute(u, 4));
    }
    const m = p.material as THREE.MeshStandardMaterial;
    const c = recolor(m.name, m.color ?? new THREE.Color(1, 1, 1));
    const col = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < g.attributes.position.count; k++) {
      col[k * 3] = c.r;
      col[k * 3 + 1] = c.g;
      col[k * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  });
  const merged = mergeGeometries(geos, false);
  if (!merged) throw new Error("stage: could not merge the character's parts");
  const first = parts[0];
  for (const mat of [material, outline]) {
    const m = new THREE.SkinnedMesh(merged, mat);
    m.frustumCulled = false;
    m.bind(first.skeleton, first.bindMatrix);
    first.parent!.add(m);
  }
  for (const p of parts) p.parent!.remove(p);

  scene.position.set(0, 0, 0);
  scene.quaternion.identity();
  scene.scale.setScalar(scale);
  scene.updateMatrixWorld(true);
  const w = (name: string) =>
    bone(scene, name).getWorldPosition(new THREE.Vector3());
  return {
    root: scene,
    clips: actor.clips,
    onBeat: actor.onBeat,
    gait: actor.gait,
    scale,
    thigh: w(B.upLeg[0]).distanceTo(w(B.lowLeg[0])),
    shin: w(B.lowLeg[0]).distanceTo(w(B.legEnd[0])),
    upperArm: w(B.upArm[0]).distanceTo(w(B.lowArm[0])),
    foreArm: w(B.lowArm[0]).distanceTo(w(B.palm[0])),
  };
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _wq = new THREE.Quaternion();

/** Turn a bone so its child's joint points at a world-space target. */
function aim(b: THREE.Object3D, child: THREE.Object3D, target: THREE.Vector3) {
  b.updateWorldMatrix(true, true);
  b.getWorldPosition(_a);
  child.getWorldPosition(_b);
  const cur = _b.sub(_a);
  const want = _c.copy(target).sub(_a);
  if (cur.lengthSq() < 1e-12 || want.lengthSq() < 1e-12) return;
  _q.setFromUnitVectors(cur.normalize(), want.normalize());
  b.getWorldQuaternion(_wq).premultiply(_q);
  if (b.parent) b.parent.getWorldQuaternion(_pq);
  else _pq.identity();
  b.quaternion.copy(_pq.invert().multiply(_wq));
  b.updateWorldMatrix(false, true);
}

function moveTo(b: THREE.Object3D, world: THREE.Vector3) {
  const p = _a.copy(world);
  if (b.parent) {
    b.parent.updateWorldMatrix(true, false);
    b.parent.worldToLocal(p);
  }
  b.position.copy(p);
  b.updateWorldMatrix(false, true);
}

/** One walking figure: a clone of a template with its own skeleton and walk. */
export class Figure {
  readonly root: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions: Partial<Record<Move, THREE.AnimationAction>> = {};
  private body: THREE.Object3D;
  private bodyRest: THREE.Vector3;
  private upLeg: THREE.Object3D[];
  private lowLeg: THREE.Object3D[];
  private legEnd: THREE.Object3D[];
  private foot: THREE.Object3D[];
  private upArm: THREE.Object3D[];
  private lowArm: THREE.Object3D[];
  private palm: THREE.Object3D[];

  constructor(readonly t: Template) {
    this.root = cloneSkinned(t.root);
    this.mixer = new THREE.AnimationMixer(this.root);
    for (const m of Object.keys(t.clips) as Move[]) {
      const a = this.mixer.clipAction(t.clips[m]!);
      a.play();
      a.setEffectiveWeight(0);
      this.actions[m] = a;
    }
    const r = this.root;
    this.body = bone(r, B.body);
    this.bodyRest = this.body.position.clone();
    this.upLeg = B.upLeg.map((n) => bone(r, n));
    this.lowLeg = B.lowLeg.map((n) => bone(r, n));
    this.legEnd = B.legEnd.map((n) => bone(r, n));
    this.foot = B.foot.map((n) => bone(r, n));
    this.upArm = B.upArm.map((n) => bone(r, n));
    this.lowArm = B.lowArm.map((n) => bone(r, n));
    this.palm = B.palm.map((n) => bone(r, n));
  }

  /**
   * Stand the figure at a point, turned to a heading (radians about Y; 0 faces +Z), doing a blend
   * of moves: each with its clip time and weight.
   */
  pose(
    x: number,
    y: number,
    z: number,
    yaw: number,
    moves: [Move, number, number][],
  ) {
    for (const a of Object.values(this.actions)) a!.setEffectiveWeight(0);
    for (const [m, time, weight] of moves) {
      const a = this.actions[m] ?? this.actions.walk!;
      a.time = time;
      a.setEffectiveWeight(weight);
    }
    this.mixer.update(0);
    if (this.t.gait.rootMotion) this.body.position.z = this.bodyRest.z;
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, yaw, 0);
    this.root.scale.setScalar(this.t.scale);
    this.root.updateMatrixWorld(true);
  }

  /** Where a foot is (0 left, 1 right). */
  footAt(side: number, out: THREE.Vector3) {
    return this.foot[side].getWorldPosition(out);
  }

  /** Lift a foot by dy, bending the knee in the plane the walk already bends it in. */
  liftFoot(side: number, dy: number) {
    if (Math.abs(dy) < 1e-4) return;
    const hip = this.upLeg[side].getWorldPosition(new THREE.Vector3());
    const knee = this.lowLeg[side].getWorldPosition(new THREE.Vector3());
    const ankle = this.legEnd[side].getWorldPosition(new THREE.Vector3());
    const foot = this.foot[side].getWorldPosition(new THREE.Vector3());
    const target = ankle.clone();
    target.y += dy;
    const a = this.t.thigh;
    const b = this.t.shin;
    const dir = target.clone().sub(hip);
    const D = Math.min(dir.length(), (a + b) * 0.999);
    dir.normalize();
    target.copy(hip).addScaledVector(dir, D);
    const x = (a * a - b * b + D * D) / (2 * D);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    const bend = knee.clone().sub(hip);
    bend.addScaledVector(dir, -bend.dot(dir));
    if (bend.lengthSq() < 1e-8)
      bend.set(0, 0, 1).applyQuaternion(this.root.quaternion);
    bend.normalize();
    const newKnee = hip
      .clone()
      .addScaledVector(dir, x)
      .addScaledVector(bend, h);
    aim(this.upLeg[side], this.lowLeg[side], newKnee);
    aim(this.lowLeg[side], this.legEnd[side], target);
    // the foot bone sits beside the leg in this rig; carry it with the ankle
    moveTo(this.foot[side], foot.add(target.sub(ankle)));
  }

  shoulderJoint(side: number, out: THREE.Vector3) {
    return this.upArm[side].getWorldPosition(out);
  }

  setArm(side: number, elbow: THREE.Vector3, hand: THREE.Vector3) {
    aim(this.upArm[side], this.lowArm[side], elbow);
    aim(this.lowArm[side], this.palm[side], hand);
  }
}
