// A test scene with known answers, for proving anim's checks (docs/roadmap.md item 1).
// ?bad=1 breaks it on purpose: the craft banks against its turns, teleports at 3 s, flies through
// the rock at 5 s, the camera sits inside the rock at 7 s, a 1 s white flash at 8 s, and one shot.
// Good: banks into turns, no contact, short flash, a new shot every 2.5 s.
import * as THREE from "three";
import type { SceneModule } from "../../../lib/contract";
import { actors, cameraInfo } from "../../../lib/probes";
import { createWeapons } from "../../../lib/weapons";

const bad = new URLSearchParams(location.search).has("bad");
const scene: SceneModule = {
  LOOP: 10, SECTIONS: [5], POSTER_T: 1,
  create(canvas) {
    const r = new THREE.WebGLRenderer({ canvas }), s = new THREE.Scene(); s.background = new THREE.Color("#30241c");
    s.add(new THREE.HemisphereLight("#fff", "#443", 2));
    const craft = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.4, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#f2e6cc" })); craft.userData.nose = [0, 0, 1]; s.add(craft);
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(2), new THREE.MeshStandardMaterial({ color: "#5a4a3a" })); s.add(rock);
    const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500);
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true }));
    let shot = "";
    // weapons: the craft fires at the rock; bad mode fires sideways (aims at a point off the nose)
    const w = createWeapons(s, { color: "#ffd27a" });
    const poseAt = (t: number) => { const o = new THREE.Object3D(); const p = pos(t); if (bad && t > 3) p.x += 15; o.position.copy(p); o.lookAt(pos(t + 0.05).add(new THREE.Vector3(bad && t > 3 ? 15 : 0, 0, 0))); o.rotateY(Math.PI); o.updateMatrix(); return o.matrix; };
    w.shooter("craft", poseAt, [new THREE.Vector3(0, 0, -1.3)]);
    w.collider("rock", (t) => (bad && t > 4.8 && t < 5.4 ? pos(t) : new THREE.Vector3()), 2);
    w.collider("sidewall", () => new THREE.Vector3(30, 0, 0), 3);
    if (bad) w.burst("craft", 1, 4, 0.5, { aimAt: "sidewall" }); else w.burst("craft", 1, 4, 0.5, {});
    const pos = (t: number) => { const a = t * 0.6; return new THREE.Vector3(Math.cos(a) * 20, 0, Math.sin(a) * 20); };
    return {
      render(t) {
        const p = pos(t), ahead = pos(t + 0.05);
        if (bad && t > 3) p.x += 15, ahead.x += 15;                 // teleport at 3 s
        craft.position.copy(p); craft.lookAt(ahead);
        craft.rotateZ((bad ? -1 : 1) * 0.5);                         // bank: top tipped toward the circle's centre when good
        rock.position.copy(bad && t > 4.8 && t < 5.4 ? p : new THREE.Vector3(0, 0, 0));
        const k = bad ? 0 : Math.floor(t / 2.5); shot = "s" + k;
        const off = [new THREE.Vector3(0, 3, -9), new THREE.Vector3(8, 2, 0), new THREE.Vector3(0, 12, 0.1), new THREE.Vector3(-6, 1, 6)][k % 4];
        if (bad && t > 6.9 && t < 7.3) cam.position.copy(rock.position); else cam.position.copy(p).add(off.applyQuaternion(craft.quaternion.clone().normalize()));
        cam.lookAt(p);
        const fl = bad ? (t > 8 && t < 9 ? 1 : 0) : Math.max(0, 1 - Math.abs(t - 8) / 0.1);
        flash.material.opacity = fl; cam.add(flash); flash.position.set(0, 0, -0.5); s.add(cam);
        w.update(t);
        r.render(s, cam);
      },
      resize(w, h) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
      dispose() { r.dispose(); },
      probe: (n) => n === "actors" ? actors(cam, [["craft", "hero", craft, 1.3], ["rock", "prop", rock, 2]]) : n === "camera" ? cameraInfo(cam, shot) : n === "shots" ? w.probe(0) : undefined,
    };
  },
};
export default scene;
