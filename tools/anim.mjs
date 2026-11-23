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
const CHROME = process.env.CHROME || "/usr/bin/google-chrome-stable";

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
  probe <scene> <name>          print scene probe values          --from 0 --to 4 --step 0.04
  page <url>                    screenshot a real page            -s 1440x900,390x844 --gpu --reduced --nogl --wait 1500
  cvd <png...>                  red-green colour-blind versions (deutan, protan) beside each image
  sync <scene> [--to DIR]       copy the scene's files to where it is used (scene.json "live")
  review <scene> [--bg]         the animation-reviewer agent judges the sheet, the transition strips (and its colour-blind versions) against
                                the brief and lessons; prints PASS or REVISE with findings; exit 1 on REVISE
                                --model opus  --extra img.png,img2.png
  models <glb...>               one labelled image of the models side by side, each turned three-quarters, with a 1 m grid
                                (add -q "which fits ..." to have a model look at it and answer)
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
    to: { type: "string" }, bg: { type: "boolean" }, model: { type: "string" }, extra: { type: "string" }, q: { type: "string", short: "q" }, reduced: { type: "boolean" }, nogl: { type: "boolean" }, wait: { type: "string" }, help: { type: "boolean", short: "h" },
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

const commands = {
  async build([scene]) { console.log(await build(scene)); },

  async shoot([scene]) {
    const ts = times(); if (!ts) throw new Error("shoot needs -t");
    const s = await open(scene, o.gpu ? "gpu" : "swiftshader", W, H);
    for (const t of ts) { const f = path.join(outDir(scene), `${scene}-${W}x${H}-${t}${o.gpu ? "-gpu" : ""}.png`); fs.writeFileSync(f, await frame(s.page, t)); console.log(f); }
    await s.close();
  },

  async rec([scene]) {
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
    await commands.cvd([sheet]);
    const ph = await open(scene, "swiftshader", 390, 220, ""), small = path.join(dir, `${scene}-390-poster.png`);
    fs.writeFileSync(small, await frame(ph.page, ph.meta.POSTER_T)); await ph.close();
    const imgs = [sheet, sheet.replace(/\.png$/, "-deutan.png"), ...(strip ? [strip] : []), small, ...(o.extra ? o.extra.split(",").map((p) => path.resolve(p)) : [])];
    const brief = path.join(ROOT, "scenes", scene, "brief.md");
    const prompt = `Review the animation scene "${scene}". Its brief is ${brief}. Images (read each one with the Read tool):\n${imgs.map((i) => "- " + i).join("\n")}\nThe first image is a contact sheet: 16 frames evenly spread over the whole loop, each labelled with its time. The second is the same sheet as a deuteranope sees it.${strip ? " The third shows each section change and the loop seam: one row per change, 7 frames 0.2 s apart around it, labelled with their times." : ""} Then the poster frame at 390 px wide, as on a phone. A previous review, if any, is ${path.join(dir, "review-previous.md")}: say which of its findings are fixed. The builder's notes for this round, if any, are ${path.join(ROOT, "scenes", scene, "notes.md")}: read them, including any disputed findings. Judge as Dawid would, against the brief, lessons/ and ~/.claude/taste/dawid.md. End with a line that is exactly PASS or REVISE, after the findings.`;
    const out = execFileSync("claude", ["-p", prompt, "--agent", "animation-reviewer", "--model", o.model || "opus", "--allowedTools", "Read,Glob,Grep", "--add-dir", path.join(process.env.HOME, ".claude/taste")], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24, timeout: 900000 });
    const f = path.join(dir, "review.md"); fs.writeFileSync(f, out);
    console.log(out.trim()); console.log("\n(saved to " + f + ")");
    if (!/\bPASS\s*$/.test(out.trim())) process.exitCode = 1;
    } finally { fs.rmSync(path.join(dir, "review.pending"), { force: true }); }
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
      await page.goto(`${srv.url}index.html?w=${w}&h=${h}&t=0&file=${encodeURIComponent(path.basename(abs[i]))}`);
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
