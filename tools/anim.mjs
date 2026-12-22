#!/usr/bin/env node
// anim: make and check a scene in scenes/<name>/ frame by frame. `anim help` lists the commands.
import { build as esbuild } from "esbuild";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, ".anim");
// Chrome on Linux, else on macOS; CHROME names another.
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome-stable", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((f) => fs.existsSync(f)) || "/usr/bin/google-chrome-stable";

const HELP = `anim <command> [scene] [options]

  build <scene>                 bundle scenes/<scene>/entry.ts into .anim/<scene>/
  shoot <scene> -t 1,2.5        stills at those seconds          -s 1440x810 --gpu --small --view JSON
  rec <scene> --from 0 --secs 8 frame-exact mp4                  --fps 30 -s 1280x720 --gpu
  sheet <scene>                 contact sheet over one loop      --n 16 --from 0 --to LOOP -s 480x270
  gpucheck <scene> [-t 1,2]     same frames on SwiftShader and the real GPU; fails on a black or different frame
                                default: --n 8 times spread over the loop, so every section is seen
  perf <scene>                  ms per frame on the real GPU     --throttle 4 -s 1440x810 --small
  motion <scene>                pass/fail foot checks over the loop: planted feet slide, sink or float
                                (needs probe "feet": [[group, [x,y,z,ground], [x,y,z,ground]], ...])
                                --fps 30 --slide 0.03 --gap 0.03 --from --to
  physics <scene>               motion that breaks physics: speed and acceleration (g), teleports, banking against the
                                turn, actors touching, the camera inside an actor or jerking; needs probes
                                "actors" and "camera" (lib/probes.ts)
  timing <scene>                shot lengths, cuts, and how long the screen is blank or washed out, per section
  closeups <scene> [-t ...]     each actor cropped from a 1920x1080 frame, for judging model and shading detail
  strip <scene> --at T          a filmstrip, 8 frames over 1 s from T (--secs, --fps), for judging motion
  probe <scene> <name>          print scene probe values          --from 0 --to 4 --step 0.04
  page <url>                    screenshot a real page            -s 1440x900,390x844 --gpu --reduced --nogl --wait 1500
  cvd <png...>                  red-green colour-blind versions (deutan, protan) beside each image
  sync <scene> [--to DIR]       copy the scene's files to where it is used (scene.json "live")
  review <scene> [--bg]         four reviewers at once: THE GATE (6 random full-size frames: would this go on the site?), composition and colour (sheet, transitions,
                                phone), rendering and detail (close-ups), motion, physics and timing (filmstrips plus
                                anim physics and anim timing); PASS only when all three pass. Judged against
                                the brief and lessons; prints PASS or REVISE with findings; exit 1 on REVISE
                                --model opus  --extra img.png,img2.png
  models <glb...>               one labelled image of the models side by side, each turned three-quarters, with a 1 m grid
                                (-t turns them: 0.37 looks at a +z-nosed model from behind, at its nozzles)
                                (add -q "which fits ..." to have a model look at it and answer)
  dawid <scene>                 Dawid's items (scenes/<scene>/dawid.md): which the latest review shows fixed. rec refuses until all are
  status <scene>                is a review running, its verdict, and whether the scene changed since
  look <png...> -q "question"   a model looks at images and answers (eyes for a session that has none)
  live <scene>                  serve the scene and print its URL, for a look in a real browser

Output goes to .anim/<scene>/out/ unless -o is given. Every command builds first.`;

const { values: o, positionals: [cmd, ...pos] } = parseArgs({
  allowPositionals: true,
  options: {
    t: { type: "string", short: "t" }, size: { type: "string", short: "s" }, out: { type: "string", short: "o" },
    gpu: { type: "boolean" }, small: { type: "boolean" }, view: { type: "string" },
    from: { type: "string" }, to: { type: "string" }, secs: { type: "string" }, fps: { type: "string" },
    n: { type: "string" }, slide: { type: "string" }, gap: { type: "string" }, step: { type: "string" }, throttle: { type: "string" },
    to: { type: "string" }, bg: { type: "boolean" }, model: { type: "string" }, extra: { type: "string" }, q: { type: "string", short: "q" }, force: { type: "boolean" }, top: { type: "boolean" }, seed: { type: "string" }, at: { type: "string" }, pass: { type: "string" }, qs: { type: "string" }, reduced: { type: "boolean" }, nogl: { type: "boolean" }, wait: { type: "string" }, help: { type: "boolean", short: "h" },
  },
});

const size = (def) => (o.size || def).split(",").map((s) => s.split("x").map(Number));
const [[W, H]] = size("1280x720");
const outDir = (scene) => { const d = o.out ? path.resolve(o.out) : path.join(OUT, scene, "out"); fs.mkdirSync(d, { recursive: true }); return d; };

const FLAGS = {
  // the software renderer: the same pixels on every machine, slow, and blind to driver bugs
  swiftshader: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  // the desktop's NVIDIA card through ANGLE on Vulkan, like Chrome on Dawid's desktop
  gpu: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--enable-gpu"],
  nogl: ["--disable-gpu", "--disable-webgl", "--disable-3d-apis"],
};
const launch = (kind) => chromium.launch({ executablePath: CHROME, args: FLAGS[kind] });

async function build(scene, extraAssets = []) {
  let dir = path.join(ROOT, "scenes", scene);
  if (!fs.existsSync(dir)) dir = path.join(ROOT, "tools/scenes", scene);
  if (!fs.existsSync(path.join(dir, "entry.ts"))) throw new Error(`no scenes/${scene}/entry.ts`);
  const dist = path.join(OUT, scene);
  fs.mkdirSync(dist, { recursive: true });
  const gen = path.join(dist, "entry.gen.ts");
  fs.writeFileSync(gen, `import S from ${JSON.stringify(path.join(dir, "entry.ts"))};\nimport { host } from ${JSON.stringify(path.join(ROOT, "tools/runtime/host.ts"))};\nhost(S);\n`);
  await esbuild({ entryPoints: [gen], bundle: true, format: "esm", outfile: path.join(dist, "main.js"), logLevel: "warning", nodePaths: [path.join(ROOT, "node_modules")] });
  fs.writeFileSync(path.join(dist, "index.html"), `<!doctype html><meta charset="utf-8"><body><script type="module" src="main.js"></script></body>`);
  if (fs.existsSync(path.join(dir, "assets"))) fs.cpSync(path.join(dir, "assets"), path.join(dist, "assets"), { recursive: true });
  for (const f of extraAssets) { fs.mkdirSync(path.join(dist, "assets"), { recursive: true }); fs.copyFileSync(f, path.join(dist, "assets", path.basename(f))); }
  return dist;
}

function serve(dir) {
  const types = { ".html": "text/html", ".js": "text/javascript", ".glb": "model/gltf-binary", ".png": "image/png", ".webp": "image/webp", ".ktx2": "image/ktx2", ".json": "application/json" };
  const srv = http.createServer((req, res) => {
    if (req.url === "/favicon.ico") { res.writeHead(204).end(); return; }
    const p = path.join(dir, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() })));
}

/** open the scene at w x h in a browser and return the page, ready for __anim calls */
async function open(scene, kind, w, h, extra = "") {
  const srv = await serve(await build(scene));
  const browser = await launch(kind);
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on("pageerror", (e) => console.error("pageerror:", e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.error(`console.${m.type()}:`, m.text().slice(0, 300)); });
  const q = new URLSearchParams({ w, h }); if (o.small) q.set("small", ""); if (o.view) q.set("view", o.view);
  if (o.qs) for (const [k, v] of new URLSearchParams(o.qs)) q.set(k, v);
  await page.goto(srv.url + "index.html?" + q + extra);
  await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  const meta = await page.evaluate(() => ({ LOOP: __anim.LOOP, BEAT: __anim.BEAT, SECTIONS: __anim.SECTIONS, POSTER_T: __anim.POSTER_T, renderer: __anim.renderer() }));
  return { page, meta, close: async () => { await browser.close(); srv.close(); } };
}

const frame = async (page, t) => { await page.evaluate((t) => __anim.render(t), t); return page.screenshot(); };
const times = () => (o.t ? o.t.split(",").map(Number) : null);
const num = (v, d) => (v === undefined ? d : v === "LOOP" ? null : Number(v));

function luma(png) {
  const { data } = PNG.sync.read(png); let s = 0;
  for (let i = 0; i < data.length; i += 4) s += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  return s / (data.length / 4) / 255;
}

// Machado, Oliveira & Fernandes 2009, severity 1.0, applied in linear RGB
const CVD = {
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
};
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const srgb = (c) => { c = Math.min(1, Math.max(0, c)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); };

/** One image: a row per section change and the loop seam, 7 frames 0.2 s apart around each. */
async function transitions(scene, dir) {
  const [w, h] = [320, 180];
  const s = await open(scene, "swiftshader", w, h);
  const cuts = [...(s.meta.SECTIONS ?? []), 0];
  if (cuts.length === 1 && !s.meta.SECTIONS?.length) { /* only the loop seam */ }
  const tdir = path.join(dir, "transitions"); fs.rmSync(tdir, { recursive: true, force: true }); fs.mkdirSync(tdir);
  let k = 0;
  for (const c of cuts) for (let j = -3; j <= 3; j++) {
    const t = (((c + j * 0.2) % s.meta.LOOP) + s.meta.LOOP) % s.meta.LOOP;
    const raw = path.join(tdir, "raw.png"); fs.writeFileSync(raw, await frame(s.page, t));
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", raw, "-vf", `drawtext=text='${t.toFixed(2)}s':x=6:y=6:fontsize=14:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=3`, path.join(tdir, String(k++).padStart(3, "0") + ".png")]);
  }
  await s.close();
  const out = path.join(dir, `${scene}-transitions.png`);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", "1", "-i", path.join(tdir, "%03d.png"), "-vf", `tile=7x${cuts.length}:padding=3:color=black`, "-frames:v", "1", out]);
  return out;
}


/** sweep probes over the loop in one page call: [[t, {actors, camera}], ...] */
async function sweep(scene, fps) {
  const s = await open(scene, "swiftshader", 64, 36);
  const rows = await s.page.evaluate(([fps]) => {
    const out = []; for (let t = 0; t < __anim.LOOP; t += 1 / fps) { __anim.render(t); out.push([t, __anim.probe("actors"), __anim.probe("camera")]); } return out;
  }, [fps]);
  await s.close();
  return { rows, meta: s.meta };
}
const sub = (a, b) => a.map((v, i) => v - b[i]), len = (a) => Math.hypot(...a);
const rotate = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v; const ix = w * a + y * c - z * b, iy = w * b + z * a - x * c, iz = w * c + x * b - y * a, iw = -x * a - y * b - z * c;
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; };
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sectionOf = (t, meta) => { const c = [0, ...(meta.SECTIONS ?? [])]; let k = 0; for (let i = 0; i < c.length; i++) if (t >= c[i]) k = i; return k; };

async function physicsReport(scene) {
  const fps = 30, { rows, meta } = await sweep(scene, fps), lines = [], bad = [];
  if (!rows[0][1] || !rows[0][2]) return { text: `scene ${scene} has no "actors" and "camera" probes; add them with lib/probes.ts. Without them motion cannot be measured.`, bad: ["no probes"] };
  const names = rows[0][1].map((a) => a.name);
  for (const name of names) {
    const tr = rows.map(([t, A]) => ({ t, a: A.find((x) => x.name === name) })).filter((r) => r.a);
    if (tr.length < 5) continue;
    const kind = tr[0].a.kind, dt = 1 / fps;
    const vel = tr.slice(1).map((r, i) => sub(r.a.pos, tr[i].a.pos).map((d) => d / dt));
    const speeds = vel.map(len), med = [...speeds].sort((a, b) => a - b)[speeds.length >> 1] || 0;
    const jumps = speeds.map((v, i) => [v, tr[i + 1].t]).filter(([v]) => med > 0.1 && v > 6 * med && v > 20);
    const acc = vel.slice(1).map((v, i) => len(sub(v, vel[i])) / dt / 9.81);
    const accOk = acc.map((g, i) => [g, tr[i + 2].t]).filter(([g]) => g < 40);   // jumps above are teleports, counted apart
    const maxAcc = accOk.reduce((m, x) => (x[0] > m[0] ? x : m), [0, 0]);
    // banking: a craft turning left should roll left. Compare roll with the sideways acceleration.
    let against = 0, turns = 0;
    if (kind !== "prop") for (let i = 1; i < vel.length; i++) {
      const v0 = vel[i], sp = len(v0); if (sp < 2) continue;
      const a = sub(vel[i], vel[i - 1]).map((d) => d / dt), fwd = v0.map((c) => c / sp);
      const side = cross([0, 1, 0], fwd), lat = dot(a, side); if (Math.abs(lat) < 3) continue;
      const up = rotate(tr[i + 1].a.quat, [0, 1, 0]), roll = dot(up, side);
      // side is the craft's left; turning left (lat > 0) the top must tip left (roll > 0): a coordinated turn tips the top toward the centre
      turns++; if (Math.sign(roll) !== Math.sign(lat) && Math.abs(roll) > 0.05) against++;
    }
    // heading: does the craft point where it flies? Compare its forward axis with its velocity.
    // The probe may say which local axis is the nose (forward: [0,0,1]); otherwise each local axis is tried.
    let heading = "";
    if (kind !== "prop") {
      if (!tr[0].a.forward) bad.push(`${name}: its nose is unknown (load it with lib/models.ts so the probe knows which way it points)`);
      const axes = tr[0].a.forward ? [tr[0].a.forward] : [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      const errs = axes.map(() => []);
      for (let i = 0; i < vel.length; i++) { const sp = len(vel[i]); if (sp < 2) continue; const v = vel[i].map((c) => c / sp);
        axes.forEach((ax, k) => errs[k].push(Math.acos(Math.max(-1, Math.min(1, dot(rotate(tr[i + 1].a.quat, ax), v)))) * 180 / Math.PI)); }
      if (errs[0].length) {
        const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
        const best = errs.map((e, k) => [med(e), k]).sort((a, b) => a[0] - b[0])[0];
        const e = errs[best[1]], off = e.filter((x) => x > 30).length / e.length;
        const axisName = (ax) => (ax[0] ? (ax[0] > 0 ? "+x" : "-x") : ax[1] ? (ax[1] > 0 ? "+y" : "-y") : ax[2] > 0 ? "+z" : "-z");
        heading = `; nose ${tr[0].a.forward ? "(declared " + axisName(axes[0]) + ")" : "(best axis " + axisName(axes[best[1]]) + ")"} off the direction of flight by median ${best[0].toFixed(0)} deg, over 30 deg in ${(off * 100).toFixed(0)}% of moving frames`;
        if (best[0] > 20 || off > 0.2) bad.push(`${name} does not face where it flies (median ${best[0].toFixed(0)} deg off)`);
      }
    }
    const l = `${name} (${kind}): speed median ${med.toFixed(1)} m/s, max ${Math.max(...speeds).toFixed(1)}; max acceleration ${maxAcc[0].toFixed(1)} g at ${maxAcc[1].toFixed(2)}s; teleports ${jumps.length}${jumps.length ? " at " + jumps.slice(0, 5).map((j) => j[1].toFixed(2) + "s").join(", ") : ""}${heading}${turns ? `; banks against the turn in ${against} of ${turns} turning frames` : kind !== "prop" ? "; never turns hard enough to bank" : ""}`;
    lines.push(l);
    if (jumps.length && kind !== "prop") bad.push(`${name} teleports`);
    if (kind !== "prop" && maxAcc[0] > 15) bad.push(`${name} accelerates at ${maxAcc[0].toFixed(0)} g`);
    if (turns > 10 && against / turns > 0.3) bad.push(`${name} banks against its turns`);
  }
  // shots (lib/weapons.ts probe "shots"): each must leave its shooter along the nose (or lead a
  // target within 25 deg of the nose), and must stop at what it hits
  const shots = await (async () => { const x = await open(scene, "swiftshader", 64, 36); const v = await x.page.evaluate(() => { __anim.render(0); return __anim.probe("shots"); }); await x.close(); return v; })();
  if (shots === undefined || shots === null) lines.push(`shots: the scene has no "shots" probe (fire with lib/weapons.ts so shots can be checked)`);
  else {
    let off = 0, hits = 0; const offAt = [];
    for (const sh of shots) { const a = Math.acos(Math.max(-1, Math.min(1, dot(sh.dir, sh.nose)))) * 180 / Math.PI; if (a > 25) { off++; if (offAt.length < 4) offAt.push(`${sh.shooter}@${sh.t0}s ${a.toFixed(0)} deg`); } if (sh.hit) hits++; }
    lines.push(`shots: ${shots.length}, ${hits} hit something, ${off} fired more than 25 deg off the nose${offAt.length ? " (" + offAt.join(", ") + ")" : ""}`);
    if (off) bad.push(`${off} shots fired off the nose`);
  }
  // contact: any two actors closer than their radii
  const touches = new Map();
  for (const [t, A] of rows) for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const d = len(sub(A[i].pos, A[j].pos)) - A[i].radius - A[j].radius;
    if (d < 0 && (A[i].kind !== "prop" || A[j].kind !== "prop")) { const k = `${A[i].name} + ${A[j].name}`; const e = touches.get(k) ?? { n: 0, t: [], worst: 0 }; e.n++; if (e.t.length < 4) e.t.push(t.toFixed(2)); e.worst = Math.min(e.worst, d); touches.set(k, e); }
  }
  for (const [k, e] of touches) { lines.push(`TOUCH ${k}: ${e.n} frames (${(e.n / fps).toFixed(1)} s), overlap up to ${(-e.worst).toFixed(1)} m, at ${e.t.join(", ")}s`); if (/hero|opponent/.test(k) || e.n > 3) bad.push(`${k} touch`); }
  // camera: inside an actor, jerk spikes inside a shot
  const cam = rows.map(([t, A, c]) => ({ t, c, A }));
  let inside = []; for (const { t, c, A } of cam) for (const a of A) if (len(sub(c.pos, a.pos)) < a.radius * 0.9) inside.push(`${a.name} at ${t.toFixed(2)}s`);
  if (inside.length) { lines.push(`CAMERA INSIDE ${inside.length} frames: ${inside.slice(0, 6).join(", ")}`); bad.push("camera inside an actor"); }
  const cv = cam.slice(1).map((r, i) => (r.c.shot === cam[i].c.shot ? sub(r.c.pos, cam[i].c.pos).map((d) => d * fps) : null));
  let jerks = 0, jt = [];
  for (let i = 2; i < cv.length; i++) if (cv[i] && cv[i - 1] && cv[i - 2]) { const j = len(sub(sub(cv[i], cv[i - 1]), sub(cv[i - 1], cv[i - 2]))) * fps * fps; if (j > 400) { jerks++; if (jt.length < 5) jt.push(cam[i].t.toFixed(2)); } }
  lines.push(`camera: ${jerks} jerky frames inside shots${jt.length ? " at " + jt.join(", ") + "s" : ""}`);
  if (jerks > 6) bad.push("camera jerks");
  return { text: lines.join("\n"), bad };
}

async function timingReport(scene) {
  const fps = 15, s = await open(scene, "swiftshader", 160, 90);
  const meta = s.meta, frames = [];
  for (let t = 0; t < meta.LOOP; t += 1 / fps) {
    const png = PNG.sync.read(await frame(s.page, t));
    let sum = 0, sq = 0; const n = png.data.length / 4;
    for (let i = 0; i < png.data.length; i += 4) { const y = (0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]) / 255; sum += y; sq += y * y; }
    const mean = sum / n, sd = Math.sqrt(Math.max(0, sq / n - mean * mean));
    const cam = await s.page.evaluate(() => __anim.probe("camera"));
    frames.push({ t, mean, sd, data: png.data, shot: cam?.shot ?? null });
  }
  await s.close();
  const lines = [], bad = [];
  // blank: almost one flat tone (a flash, a fade or black)
  const blank = frames.filter((f) => f.sd < 0.012 || f.mean > 0.85 || f.mean < 0.02);
  const runs = []; let cur = null;
  for (const f of frames) { const b = blank.includes(f); if (b && !cur) cur = { a: f.t, b: f.t }; else if (b) cur.b = f.t; else if (cur) { runs.push(cur); cur = null; } }
  if (cur) runs.push(cur);
  const blankS = blank.length / fps;
  lines.push(`blank or washed-out screen: ${blankS.toFixed(2)} s of ${meta.LOOP} s (${((blankS / meta.LOOP) * 100).toFixed(1)}%)${runs.length ? ", in runs " + runs.map((r) => `${r.a.toFixed(2)}-${(r.b + 1 / fps).toFixed(2)}s`).join(", ") : ""}`);
  if (blankS / meta.LOOP > 0.05) bad.push("over 5% of the loop is blank");
  for (const r of runs) if (r.b + 1 / fps - r.a > 0.35) bad.push(`blank for ${(r.b + 1 / fps - r.a).toFixed(2)} s at ${r.a.toFixed(2)}s`);
  // shots: from the camera probe's shot names when given, else from big frame changes
  const cuts = [0];
  for (let i = 1; i < frames.length; i++) {
    let cut = false;
    if (frames[i].shot !== null && frames[i - 1].shot !== null) cut = frames[i].shot !== frames[i - 1].shot;
    else { let d = 0; const A = frames[i].data, B = frames[i - 1].data; for (let k = 0; k < A.length; k += 4) d += Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]); cut = d / (A.length / 4) / 765 > 0.25; }
    if (cut) cuts.push(frames[i].t);
  }
  cuts.push(meta.LOOP);
  const shots = cuts.slice(1).map((c, i) => ({ a: cuts[i], len: c - cuts[i] }));
  const by = {};
  for (const sh of shots) (by[sectionOf(sh.a, meta)] ??= []).push(sh.len);
  for (const [k, L] of Object.entries(by)) {
    const long = Math.max(...L);
    lines.push(`section ${+k + 1}: ${L.length} shots, lengths ${L.map((x) => x.toFixed(1)).join(" ")} s`);
    if (long > 5) bad.push(`section ${+k + 1} holds one shot for ${long.toFixed(1)} s`);
  }
  if (frames[0].shot === null) lines.push(`(no "camera" probe with shot names: shots were found from frame changes, which miss moves inside one shot)`);
  return { text: lines.join("\n"), bad };
}


/** Dawid's findings (scenes/<scene>/dawid.md) against the last review: which items the review
 * shows fixed. A video is not made until every item is fixed in the latest review. */
function dawidStatus(scene) {
  const list = path.join(ROOT, "scenes", scene, "dawid.md"), rev = path.join(OUT, scene, "out", "review.md");
  if (!fs.existsSync(list)) return { items: [], open: [] };
  const items = [...fs.readFileSync(list, "utf8").matchAll(/^(\d+)\. \*\*(.+?)\*\*/gm)].map((m) => ({ n: +m[1], title: m[2] }));
  const text = fs.existsSync(rev) ? fs.readFileSync(rev, "utf8") : "";
  const open = items.filter(({ n }) => {
    const said = [...text.matchAll(new RegExp(`Dawid ${n}\\b[^\\n]{0,12}?(not fixed|fixed)`, "gi"))].map((m) => m[1].toLowerCase());
    return !said.length || said.includes("not fixed");
  });
  return { items, open };
}

const commands = {
  async build([scene]) { console.log(await build(scene)); },

  async shoot([scene]) {
    const ts = times(); if (!ts) throw new Error("shoot needs -t");
    const s = await open(scene, o.gpu ? "gpu" : "swiftshader", W, H);
    for (const t of ts) { const f = path.join(outDir(scene), `${scene}-${W}x${H}-${t}${o.gpu ? "-gpu" : ""}.png`); fs.writeFileSync(f, await frame(s.page, t)); console.log(f); }
    await s.close();
  },

  async rec([scene]) {
    const d = dawidStatus(scene);
    if (d.open.length && !o.force) {
      console.error(`Not rendering ${scene}: ${d.open.length} of Dawid's ${d.items.length} items are not shown fixed in the latest review:\n${d.open.map((i) => `  ${i.n}. ${i.title}`).join("\n")}\nFix them, run anim review, and render when every item is fixed (--force only for a recording nobody is shown).`);
      process.exitCode = 1; return;
    }
    const fps = num(o.fps, 30), from = num(o.from, 0), secs = num(o.secs, 8);
    const s = await open(scene, o.gpu ? "gpu" : "swiftshader", W, H);
    const out = path.join(outDir(scene), `${scene}-${from}-${secs}s-${W}x${H}.mp4`);
    const dir = out + ".frames"; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    const n = Math.round(secs * fps);
    for (let i = 0; i < n; i++) fs.writeFileSync(path.join(dir, String(i).padStart(5, "0") + ".png"), await frame(s.page, from + i / fps));
    await s.close();
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", String(fps), "-i", path.join(dir, "%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", out]);
    console.log(out, n, "frames; stills in", dir);
  },

  async sheet([scene]) {
    const [[w, h]] = size("480x270"); const n = num(o.n, 16);
    const s = await open(scene, o.gpu ? "gpu" : "swiftshader", w, h);
    const from = num(o.from, 0), to = +(num(o.to, null) ?? s.meta.LOOP).toFixed(2);
    const dir = path.join(outDir(scene), `sheet-${from}-${to}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
    for (let i = 0; i < n; i++) {
      const t = from + ((to - from) * i) / n;
      const raw = path.join(dir, `raw-${i}.png`); fs.writeFileSync(raw, await frame(s.page, t));
      const beat = s.meta.BEAT ? `  beat ${(t / s.meta.BEAT).toFixed(1)}` : "";
      execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", raw, "-vf", `drawtext=text='${t.toFixed(2)}s${beat}':x=8:y=8:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=4`, path.join(dir, String(i).padStart(3, "0") + ".png")]);
      fs.rmSync(raw);
    }
    await s.close();
    const out = path.join(outDir(scene), `${scene}-sheet-${from}-${to}.png`);
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", "1", "-i", path.join(dir, "%03d.png"), "-vf", `tile=${cols}x${rows}:padding=4:color=black`, "-frames:v", "1", out]);
    console.log(out, `${n} frames from ${from}s to ${to}s`);
  },

  async gpucheck([scene]) {
    const sw = await open(scene, "swiftshader", W, H), gp = await open(scene, "gpu", W, H);
    console.log("software:", sw.meta.renderer, "\ngpu:     ", gp.meta.renderer);
    if (/swiftshader/i.test(gp.meta.renderer)) console.log("WARNING: the gpu run fell back to software; this check proves nothing");
    let bad = 0;
    for (const t of times() ?? Array.from({ length: num(o.n, 8) }, (_, i) => +((sw.meta.LOOP * (i + 0.5)) / num(o.n, 8)).toFixed(2))) {
      const a = await frame(sw.page, t), b = await frame(gp.page, t);
      const A = PNG.sync.read(a), B = PNG.sync.read(b), diff = new PNG({ width: A.width, height: A.height });
      const ratio = pixelmatch(A.data, B.data, diff.data, A.width, A.height, { threshold: 0.2 }) / (A.width * A.height);
      const la = luma(a), lb = luma(b);
      const ok = lb > 0.35 * la && ratio < 0.25;
      if (!ok) bad++;
      const f = path.join(outDir(scene), `gpucheck-${t}`);
      fs.writeFileSync(f + "-sw.png", a); fs.writeFileSync(f + "-gpu.png", b); fs.writeFileSync(f + "-diff.png", PNG.sync.write(diff));
      console.log(`${ok ? "ok  " : "FAIL"} t=${t}  luma sw ${la.toFixed(3)} gpu ${lb.toFixed(3)}  differing pixels ${(ratio * 100).toFixed(1)}%  ${f}-*.png`);
    }
    await sw.close(); await gp.close();
    if (bad) process.exitCode = 1;
  },

  async perf([scene]) {
    const s = await open(scene, "gpu", W, H, "&live");
    const cdp = await s.page.context().newCDPSession(s.page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: num(o.throttle, 1) });
    await s.page.waitForTimeout(1500);
    const r = await s.page.evaluate(() => new Promise((res) => {
      const ts = []; let last = performance.now();
      const f = (now) => { ts.push(now - last); last = now; if (ts.length < 240) requestAnimationFrame(f); else {
        ts.shift(); ts.sort((a, b) => a - b); const mean = ts.reduce((a, b) => a + b, 0) / ts.length;
        res({ meanMs: +mean.toFixed(1), p95: +ts[Math.floor(ts.length * 0.95)].toFixed(1), fps: +(1000 / mean).toFixed(1), ...__anim.stats() }); } };
      requestAnimationFrame(f); }));
    console.log(JSON.stringify({ scene, size: `${W}x${H}`, small: !!o.small, throttle: num(o.throttle, 1), renderer: s.meta.renderer, ...r }));
    await s.close();
  },

  async motion([scene]) {
    const s = await open(scene, "swiftshader", 64, 36);
    const fps = num(o.fps, 30), from = num(o.from, 0), to = num(o.to, null) ?? s.meta.LOOP;
    const maxSlide = num(o.slide, 0.03), maxGap = num(o.gap, 0.03);
    const rows = await s.page.evaluate(([from, to, fps]) => {
      const out = []; for (let t = from; t <= to; t += 1 / fps) { __anim.render(t); out.push([t, __anim.probe("feet")]); } return out;
    }, [from, to, fps]);
    await s.close();
    if (!rows[0][1]) throw new Error(`scene ${scene} has no "feet" probe`);
    let failed = 0;
    for (let gi = 0; gi < rows[0][1].length; gi++) for (const side of [1, 2]) {
      const name = `${rows[0][1][gi][0]} ${side === 1 ? "left" : "right"}`;
      const f = rows.map(([t, p]) => ({ t, x: p[gi][side][0], y: p[gi][side][1], z: p[gi][side][2], g: p[gi][side][3] }));
      // a foot is planted when it barely moves, sideways or up, for at least 3 frames running
      const still = f.map((a, i) => { const b = f[Math.min(i + 1, f.length - 1)];
        return Math.hypot(b.x - a.x, b.z - a.z) * fps < 0.15 && Math.abs(b.y - a.y) * fps < 0.15; });
      const runs = []; let start = -1;
      for (let i = 0; i <= f.length; i++) { if (i < f.length && still[i]) { if (start < 0) start = i; } else if (start >= 0) { if (i - start >= 3) runs.push([start, i - 1]); start = -1; } }
      // the foot bone's height above the surface when planted on the flat floor is this figure's normal
      const flat = runs.flatMap(([a, b]) => f.slice(a, b + 1)).filter((p) => Math.abs(p.g) < 1e-3).map((p) => p.y - p.g).sort((a, b) => a - b);
      const base = flat.length ? flat[flat.length >> 1] : null;
      let worstSlide = 0, slideAt = 0, worstGap = 0, gapAt = 0;
      for (const [a, b] of runs) {
        const d = Math.hypot(f[b].x - f[a].x, f[b].z - f[a].z); if (d > worstSlide) { worstSlide = d; slideAt = f[a].t; }
        if (base !== null) for (let i = a; i <= b; i++) { const e = f[i].y - f[i].g - base; if (Math.abs(e) > Math.abs(worstGap)) { worstGap = e; gapAt = f[i].t; } }
      }
      const raised = [...new Set(runs.map(([a]) => f[a].g).filter((g) => g > 1e-3).map((g) => g.toFixed(2)))].sort((a, b) => a - b);
      const bad = worstSlide > maxSlide || Math.abs(worstGap) > maxGap;
      if (bad) failed++;
      console.log(`${bad ? "FAIL" : "ok  "} ${name.padEnd(12)} plants ${String(runs.length).padStart(3)}  worst slide ${(worstSlide * 100).toFixed(1)} cm at ${slideAt.toFixed(2)}s  worst ${worstGap < 0 ? "sink" : "float"} ${(Math.abs(worstGap) * 100).toFixed(1)} cm at ${gapAt.toFixed(2)}s` + (raised.length ? `  planted on heights ${raised.join(" ")}` : ""));
    }
    if (failed) process.exitCode = 1;
  },


  async physics([scene]) { const r = await physicsReport(scene); console.log(r.text); console.log(r.bad.length ? "FAIL: " + r.bad.join("; ") : "ok"); if (r.bad.length) process.exitCode = 1; },

  async timing([scene]) { const r = await timingReport(scene); console.log(r.text); console.log(r.bad.length ? "FAIL: " + r.bad.join("; ") : "ok"); if (r.bad.length) process.exitCode = 1; },

  async closeups([scene]) {
    const [W2, H2] = [1920, 1080], s = await open(scene, "swiftshader", W2, H2), meta = s.meta;
    const ts = times() ?? [meta.POSTER_T, ...[0, ...(meta.SECTIONS ?? [])].map((c, i, a) => +((c + (a[i + 1] ?? meta.LOOP)) / 2).toFixed(2))];
    const dir = path.join(outDir(scene), "closeups"); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    const made = [];
    for (const t of ts) {
      const full = path.join(dir, `full-${t}.png`); fs.writeFileSync(full, await frame(s.page, t));
      const A = (await s.page.evaluate(() => __anim.probe("actors"))) ?? [];
      const seen = A.filter((a) => a.kind !== "prop" && a.rect).slice(0, 4);
      for (const a of seen) {
        let [x0, y0, x1, y1] = a.rect; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = Math.max(x1 - x0, (y1 - y0) * 16 / 9, 0.08) * 0.7;
        const w = Math.round(Math.min(1, half * 2) * W2), h = Math.round(w * 9 / 16), x = Math.round(Math.min(W2 - w, Math.max(0, cx * W2 - w / 2))), y = Math.round(Math.min(H2 - h, Math.max(0, cy * H2 - h / 2)));
        const out = path.join(dir, `${a.name}-${t}.png`);
        execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", full, "-vf", `crop=${w - (w % 2)}:${h - (h % 2)}:${x}:${y},scale=960:-2,drawtext=text='${a.name} ${t}s':x=6:y=6:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=3`, out]);
        made.push(out);
      }
      if (!seen.length) made.push(full);
    }
    await s.close();
    console.log(made.join("\n"));
    return made;
  },

  async strip([scene]) {
    const at = num(o.at, 0), secs = num(o.secs, 1), fps = num(o.fps, 8), s = await open(scene, "swiftshader", 480, 270);
    const dir = path.join(outDir(scene), `strip-${at}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    const n = Math.round(secs * fps);
    for (let i = 0; i < n; i++) { const t = +(at + i / fps).toFixed(3), raw = path.join(dir, "raw.png"); fs.writeFileSync(raw, await frame(s.page, t));
      execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", raw, "-vf", `drawtext=text='${t.toFixed(2)}s':x=6:y=6:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=3`, path.join(dir, String(i).padStart(3, "0") + ".png")]); }
    await s.close();
    const out = path.join(outDir(scene), `${scene}-strip-${at}.png`);
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", "1", "-i", path.join(dir, "%03d.png"), "-vf", `tile=4x${Math.ceil(n / 4)}:padding=3:color=black`, "-frames:v", "1", out]);
    console.log(out); return out;
  },

  async probe([scene, name]) {
    const s = await open(scene, "swiftshader", 320, 180);
    const from = num(o.from, 0), to = num(o.to, null) ?? s.meta.LOOP, step = num(o.step, 0.04);
    for (let t = from; t <= to + 1e-9; t += step) {
      const v = await s.page.evaluate(([t, name]) => { __anim.render(t); return __anim.probe(name); }, [t, name]);
      console.log(t.toFixed(3), JSON.stringify(v));
    }
    await s.close();
  },

  async page([url]) {
    const browser = await launch(o.nogl ? "nogl" : o.gpu ? "gpu" : "swiftshader");
    const dir = outDir("pages");
    for (const [w, h] of size("1440x900,390x844")) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 3 : 1, reducedMotion: o.reduced ? "reduce" : "no-preference" });
      const p = await ctx.newPage();
      p.on("pageerror", (e) => console.error("pageerror:", e.message));
      await p.goto(url, { waitUntil: "networkidle" });
      await p.waitForTimeout(num(o.wait, 1500));
      const f = path.join(dir, `${new URL(url).pathname.replace(/\W+/g, "-")}-${w}${o.gpu ? "-gpu" : ""}${o.reduced ? "-reduced" : ""}${o.nogl ? "-nogl" : ""}.png`);
      await p.screenshot({ path: f }); console.log(f); await ctx.close();
    }
    await browser.close();
  },

  async cvd(files) {
    for (const file of files) {
      const src = PNG.sync.read(fs.readFileSync(file));
      for (const [kind, m] of Object.entries(CVD)) {
        const out = new PNG({ width: src.width, height: src.height });
        for (let i = 0; i < src.data.length; i += 4) {
          const r = lin(src.data[i]), g = lin(src.data[i + 1]), b = lin(src.data[i + 2]);
          out.data[i] = srgb(m[0] * r + m[1] * g + m[2] * b);
          out.data[i + 1] = srgb(m[3] * r + m[4] * g + m[5] * b);
          out.data[i + 2] = srgb(m[6] * r + m[7] * g + m[8] * b);
          out.data[i + 3] = 255;
        }
        const f = file.replace(/\.png$/, `-${kind}.png`); fs.writeFileSync(f, PNG.sync.write(out)); console.log(f);
      }
    }
  },

  async sync([scene]) {
    const dir = path.join(ROOT, "scenes", scene), cfg = JSON.parse(fs.readFileSync(path.join(dir, "scene.json"), "utf8"));
    const to = o.to ? path.resolve(o.to) : cfg.live;
    if (!fs.existsSync(to)) throw new Error(`${to} does not exist`);
    for (const f of cfg.files) { fs.copyFileSync(path.join(dir, f), path.join(to, f)); console.log(path.join(to, f)); }
    console.log("copied; build and check the site there, and commit on its branch");
  },

  async review([scene]) {
    const dir = outDir(scene);
    if (o.bg) {
      const { spawn } = await import("node:child_process");
      const args = process.argv.slice(1).filter((a) => a !== "--bg");
      const log = fs.openSync(path.join(dir, "review.log"), "w");
      spawn(process.execPath, args, { cwd: ROOT, detached: true, stdio: ["ignore", log, log] }).unref();
      fs.writeFileSync(path.join(dir, "review.pending"), new Date().toISOString());
      console.log(`review of ${scene} started in the background; \`anim status ${scene}\` shows when it is done (3 to 6 minutes)`);
      return;
    }
    fs.writeFileSync(path.join(dir, "review.pending"), new Date().toISOString());
    if (fs.existsSync(path.join(dir, "review.md"))) fs.renameSync(path.join(dir, "review.md"), path.join(dir, "review-previous.md"));
    try {
    await commands.sheet([scene]);
    const strip = await transitions(scene, dir);
    const sheet = fs.readdirSync(dir).filter((f) => /-sheet-.*\.png$/.test(f) && !/-(deutan|protan)\.png$/.test(f)).map((f) => path.join(dir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
    const ph = await open(scene, "swiftshader", 390, 220, ""), small = path.join(dir, `${scene}-390-poster.png`);
    fs.writeFileSync(small, await frame(ph.page, ph.meta.POSTER_T)); await ph.close();
    const brief = path.join(ROOT, "scenes", scene, "brief.md");
    // evidence for the other passes
    const close = await commands.closeups([scene]);
    const meta = (await (async () => { const x = await open(scene, "swiftshader", 64, 36); await x.close(); return x.meta; })());
    const mids = [0, ...(meta.SECTIONS ?? [])].map((c, i, arr) => +((c + (arr[i + 1] ?? meta.LOOP)) / 2 - 0.5).toFixed(2));
    const strips = []; for (const at of mids) { o.at = String(at); o.secs = "1"; o.fps = "8"; strips.push(await commands.strip([scene])); }
    const phys = await physicsReport(scene), tim = await timingReport(scene);
    const measured = `Measured by anim physics:\n${phys.text}\n${phys.bad.length ? "FAILED: " + phys.bad.join("; ") : "physics checks passed"}\n\nMeasured by anim timing:\n${tim.text}\n${tim.bad.length ? "FAILED: " + tim.bad.join("; ") : "timing checks passed"}`;
    fs.writeFileSync(path.join(dir, "measured.txt"), measured);
    const gs = await open(scene, "swiftshader", 1920, 1080), gdir = path.join(dir, "gate"); fs.rmSync(gdir, { recursive: true, force: true }); fs.mkdirSync(gdir);
    let seed = Number(o.seed ?? Date.now() % 100000); const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const gateT = Array.from({ length: 6 }, () => +(rnd() * gs.meta.LOOP).toFixed(2)).sort((a, b) => a - b);
    const gate = []; for (const t of gateT) { const f = path.join(gdir, `frame-${t}.png`); fs.writeFileSync(f, await frame(gs.page, t)); gate.push(f); }
    await gs.close();
    const common = `The scene is "${scene}". Its brief is ${brief}. A previous review, if any, is ${path.join(dir, "review-previous.md")}: say which of its findings in your area are fixed. The builder's notes, if any, are ${path.join(ROOT, "scenes", scene, "notes.md")}. Dawid's own findings, if any, are ${path.join(ROOT, "scenes", scene, "dawid.md")}: for every item there that your evidence can show, say "Dawid N: fixed" or "Dawid N: not fixed" with the image and time, and every not-fixed item is a blocker. Read each image with the Read tool.`;
    const passes = {
      composition: { imgs: [sheet, ...(strip ? [strip] : []), small], ask: `Your pass is COMPOSITION AND COLOUR: does each section show what the brief says; shots and framing; the hero readable and never hidden; the poster frame; colour per section. The images: a contact sheet of 16 frames over the loop;${strip ? " each section change and the loop seam, 7 frames 0.2 s apart;" : ""} the poster frame at 390 px wide.` },
      look: { imgs: close, ask: `Your pass is RENDERING AND DETAIL, judged from close-ups cropped out of 1920x1080 frames: model detail and whether models look made or built from code shapes; materials and recolouring (no leftover stock colours); shading (toon ramp, rim light, outlines, specular), lighting direction and consistency, glow and bloom, transparency drawn wrongly (light through solids, sorting), aliasing and shimmering edges, texture blur, z-fighting, clipping through geometry, the 90s anime painted look.` },
      gate: { imgs: gate, ask: `Your pass is THE GATE. These are 6 frames at random times, at full 1920x1080, as Dawid sees them when he pauses the video and zooms in. For each frame answer one question: would Dawid put this frame on temet.ai as it is? Judge it as a finished piece next to good 90s anime and good real-time work, not against earlier versions. For each frame give yes or no and the reasons you can see. Every "no" is a blocker. Be as harsh as he is: flat unlit shading, merged or unreadable shapes, a hero cut off or lost, a plume or flame in the wrong place, placeholder-looking buildings, and stock low-poly models all mean no.` },
      motion: { imgs: strips, ask: `Your pass is MOTION, PHYSICS AND TIMING. Images: one filmstrip per section, 8 frames over 1 s, labelled with times. Judge weight and inertia, banking into turns, ease in and out, anticipation and follow-through, secondary motion (engine flicker, debris, parallax), how speed is conveyed, and whether camera moves feel motivated. Then judge these measurements, which are facts, not opinions:\n${measured}\nEvery FAILED measurement is at least a major finding unless the brief explains it.` },
    };
    const { spawn } = await import("node:child_process");
    const run = (name, p) => new Promise((res) => {
      const prompt = `${common}\n${p.ask}\nImages:\n${p.imgs.map((i) => "- " + i).join("\n")}\nReport only findings in your pass.`;
      const c = spawn("claude", ["-p", prompt, "--agent", "animation-reviewer", "--model", o.model || "opus", "--allowedTools", "Read,Glob,Grep", "--add-dir", path.join(process.env.HOME, ".claude/taste")], { cwd: ROOT });
      let out = ""; c.stdout.on("data", (d) => (out += d)); c.stderr.on("data", () => {});
      const timer = setTimeout(() => c.kill(), 900000);
      c.on("close", () => { clearTimeout(timer); res([name, out.trim() || "(the reviewer gave no answer)\nREVISE"]); });
    });
    const results = await Promise.all(Object.entries(passes).map(([n, p]) => run(n, p)));
    const verdicts = results.map(([n, t]) => [n, /\bPASS\s*$/.test(t) ? "PASS" : "REVISE"]);
    const all = verdicts.every(([, v]) => v === "PASS") ? "PASS" : "REVISE";
    const out = results.map(([n, t]) => `## ${n} pass\n\n${t}`).join("\n\n") + `\n\n## Verdict\n\n${verdicts.map(([n, v]) => `${n}: ${v}`).join(", ")}\n\n${all}\n`;
    const f = path.join(dir, "review.md"); fs.writeFileSync(f, out);
    console.log(out.trim()); console.log("\n(saved to " + f + ")");
    if (all !== "PASS") process.exitCode = 1;
    } finally { fs.rmSync(path.join(dir, "review.pending"), { force: true }); }
  },

  async dawid([scene]) {
    const d = dawidStatus(scene);
    for (const i of d.items) console.log(`${d.open.includes(i) ? "OPEN " : "fixed"} ${i.n}. ${i.title}`);
    console.log(d.open.length ? `${d.open.length} of ${d.items.length} open` : "all fixed");
    if (d.open.length) process.exitCode = 1;
  },

  async status([scene]) {
    const dir = outDir(scene), src = path.join(ROOT, "scenes", scene);
    const newest = Math.max(...fs.readdirSync(src).filter((f) => /\.(ts|json|md)$/.test(f)).map((f) => fs.statSync(path.join(src, f)).mtimeMs));
    const pend = path.join(dir, "review.pending"), rev = path.join(dir, "review.md");
    if (fs.existsSync(pend)) console.log(`review running since ${fs.readFileSync(pend, "utf8")}; log: ${path.join(dir, "review.log")}`);
    if (fs.existsSync(rev)) {
      const text = fs.readFileSync(rev, "utf8").trim(), m = fs.statSync(rev).mtimeMs;
      console.log(`last review: ${/PASS\s*$/.test(text) ? "PASS" : "REVISE"} at ${new Date(m).toISOString()}, ${newest > m ? "the scene has changed since" : "the scene has not changed since"}; ${rev}`);
    } else if (!fs.existsSync(pend)) console.log("no review yet");
  },

  async models(files) {
    const [[w, h]] = size("480x360");
    const dir = path.join(outDir("models"), "tiles"); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const abs = files.map((f) => path.resolve(f));
    const srv = await serve(await build("models", abs));
    const browser = await launch("swiftshader");
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on("pageerror", (e) => console.error("pageerror:", e.message));
    for (let i = 0; i < abs.length; i++) {
      await page.goto(`${srv.url}index.html?w=${w}&h=${h}&t=${o.t ?? 0}&file=${encodeURIComponent(path.basename(abs[i]))}${o.top ? "&top" : ""}`);
      await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
      const sz = (await page.evaluate(() => __anim.stats())).size;
      const raw = path.join(dir, `raw-${i}.png`); await page.screenshot({ path: raw });
      const label = `${path.basename(abs[i], ".glb")}  ${sz.join(" x ")}`.replace(/[':]/g, "");
      execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", raw, "-vf", `drawtext=text='${label}':x=8:y=8:fontsize=15:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=4`, path.join(dir, String(i).padStart(3, "0") + ".png")]);
      fs.rmSync(raw);
    }
    await browser.close(); srv.close();
    const cols = Math.min(4, abs.length), rows = Math.ceil(abs.length / cols);
    const out = path.join(outDir("models"), `models-${Date.now()}.png`);
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", "1", "-i", path.join(dir, "%03d.png"), "-vf", `tile=${cols}x${rows}:padding=4:color=black`, "-frames:v", "1", out]);
    console.log(out);
    if (o.q) { o.q = o.q; await commands.look([out]); }
  },

  async look(files) {
    if (!o.q) throw new Error('look needs -q "question"');
    const prompt = `${o.q}\nImages (read each with the Read tool):\n${files.map((f) => "- " + path.resolve(f)).join("\n")}\nDescribe only what you can see; say when you cannot tell.`;
    console.log(execFileSync("claude", ["-p", prompt, "--model", o.model || "sonnet", "--allowedTools", "Read"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24, timeout: 600000 }).trim());
  },

  async live([scene]) {
    const srv = await serve(await build(scene));
    console.log(`${srv.url}index.html?live&w=${W}&h=${H}   (Ctrl+C to stop)`);
    await new Promise(() => {});
  },
};

if (!cmd || o.help || cmd === "help" || !commands[cmd]) { console.log(HELP); process.exit(cmd && cmd !== "help" ? 1 : 0); }
await commands[cmd](pos);
