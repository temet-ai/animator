#!/usr/bin/env node
// Work every finding at once: one kit investigator per area ("lane"), each in its own worktree,
// all running in parallel. Each lane is reviewed in full, the lanes are compared with the
// baseline, the ones that improved are merged, the merge is reviewed, and the next iteration
// starts from it. Each lane's investigator continues across iterations (kit-ask --lane), so it
// remembers its code and its earlier fixes.
//
//   node tools/lanes.mjs <scene> [--iterations 3] [--lanes camera,look,motion]
//
// Output: .anim/<scene>/lanes/iteration-N.md (the comparison) and scenes/<scene>/reviews/.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const ROOT = path.resolve(import.meta.dirname, "..");
const { values: o, positionals: [scene] } = parseArgs({ allowPositionals: true, options: { iterations: { type: "string" }, lanes: { type: "string" }, items: { type: "string" }, backend: { type: "string" } } });
if (!scene) { console.error("usage: lanes.mjs <scene> [--iterations N] [--lanes a,b,c]"); process.exit(1); }

const AREAS = {
  camera: {
    files: "camera.ts (and timing constants in entry.ts if needed)",
    area: "COMPOSITION, CAMERA AND TIMING: section changes (Dawid items 6, 7, 8, 10: no asteroids in the city, the planet appears once, the warp closes in on the planet until it fills the frame, nothing pops in), the shots each section needs (a new shot every 2 to 4 s), framing, the hero readable and never hidden or cut off, the poster frame, flash and fade lengths, camera shake at speed, cuts, the loop seam. Findings in the composition pass, and the timing measurements and camera findings in the motion pass.",
  },
  look: {
    files: "world.ts",
    area: "RENDERING AND DETAIL: explosions (Dawid item 11: hot core, shock ring, tumbling debris, lingering smoke, blast light on nearby hulls), engine glow and thrust from the models' own nozzles (Dawid item 2), surface detail (item 4), models (replace every code-shape object with library models, including the city from library/kenney-city-kit and kenney-building-kit), recolouring every model to the palette (tools/assets/inspect.mjs, lib/recolor.ts), sky and space, the planet and its ring, transparency and draw order (nothing drawn through solids), glows and bloom, toon shading, rim light and outlines for the 90s anime look, shimmering and seams. Findings in the look pass, and colour findings in the composition pass.",
  },
  motion: {
    files: "motion.ts (and a weapons.ts using lib/weapons.ts)",
    area: "MOTION, PHYSICS AND WEAPONS: real evasion (Dawid item 12: hard breaks, rolls and jinks timed to the shot or rock that threatens, with anticipation and settle, never a constant wobble), shots fired with lib/weapons.ts from real gun positions on the ships, hitting rocks and ships with impacts (Dawid items 3 and 5), ships flying level in the city (item 9), the hero's and pursuers' paths, speed and acceleration, banking into turns, pursuers behind the hero and closing in, near misses that keep a gap, speed cues (near rocks and debris streaming past, parallax), warp streaks in the direction of travel, secondary motion (engine flicker, tumbling debris). Findings in the motion pass and every FAILED line from anim physics.",
  },
};
// --items 2,11,12: one lane per item of Dawid's list (scenes/<scene>/dawid.md), each fixing only
// that item; --items open adds a "rest" lane that checks every other item and fixes what isn't.
if (o.items) {
  const text = fs.readFileSync(path.join(ROOT, "scenes", scene, "dawid.md"), "utf8");
  const items = Object.fromEntries([...text.matchAll(/^(\d+)\. \*\*(.+?)\*\*([\s\S]*?)(?=^\d+\. \*\*|^After |(?![\s\S]))/gm)].map((m) => [m[1], (m[2] + m[3]).replace(/\s+/g, " ").trim()]));
  for (const n of o.items.split(",").filter((x) => x !== "rest")) AREAS[`item${n}`] = { files: "whatever this item needs, and nothing else", area: `DAWID ITEM ${n} ONLY: ${items[n]}` };
  if (o.items.split(",").includes("rest")) AREAS.rest = { files: "whatever each fix needs", area: `every other item in scenes/${scene}/dawid.md (not ${o.items.split(",").filter((x) => x !== "rest").join(", ")}): check each against frames with anim shoot and anim look, and fix any that is not fixed` };
}
const lanes = (o.lanes ?? (o.items ? o.items.split(",").map((n) => (n === "rest" ? "rest" : `item${n}`)).join(",") : "camera,look,motion")).split(",");
const iterations = Number(o.iterations ?? 3);
const git = (args, cwd = ROOT) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const sh = (cmd, args, cwd) => new Promise((res) => { const c = spawn(cmd, args, { cwd }); let out = ""; c.stdout.on("data", (d) => (out += d)); c.stderr.on("data", (d) => (out += d)); c.on("close", (code) => res({ code, out })); });
const reviewOf = (dir) => path.join(dir, ".anim", scene, "out", "review.md");
const score = (file) => {
  if (!fs.existsSync(file)) return null;
  const t = fs.readFileSync(file, "utf8"), per = {};
  for (const m of t.matchAll(/## (\w+) pass[\s\S]*?blockers (\d+), majors (\d+)/g)) per[m[1]] = +m[2] + +m[3];
  return { total: Object.values(per).reduce((a, b) => a + b, 0), per, pass: /\bPASS\s*$/.test(t.trim()) };
};
const fmt = (s) => (s ? `${s.total} (${Object.entries(s.per).map(([k, v]) => `${k} ${v}`).join(", ")})` : "no review");
const review = async (dir) => {
  const r = await sh(process.execPath, [path.join(dir, "tools/anim.mjs"), "review", scene], dir);
  if (!/\b(PASS|REVISE)\s*$/.test(fs.existsSync(reviewOf(dir)) ? fs.readFileSync(reviewOf(dir), "utf8").trim() : "")) console.log(`REVIEW FAILED in ${dir}:\n${r.out.slice(-1500)}`);
  return r;
};

const wtOf = (lane) => path.join(ROOT, ".lanes", `${scene}-${lane}`);
function prepare(lane, base) {
  const wt = wtOf(lane), branch = `lanes/${scene}/${lane}`;
  if (!fs.existsSync(wt)) git(["worktree", "add", "-B", branch, wt, base]);
  else { git(["reset", "--hard"], wt); git(["clean", "-fdq", "-e", "node_modules", "-e", ".anim"], wt); git(["checkout", "-B", branch, base], wt); git(["reset", "--hard", base], wt); }
  try { fs.lstatSync(path.join(wt, "node_modules")); } catch { fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(wt, "node_modules")); }
  // the lane starts from the baseline's review
  const from = reviewOf(ROOT), to = reviewOf(wt);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (fs.existsSync(from)) fs.copyFileSync(from, to);
  return wt;
}

fs.mkdirSync(path.join(ROOT, ".anim", scene, "lanes"), { recursive: true });
// no baseline review needed: the lanes start from Dawid's list and the last review, if any

for (let it = 1; it <= iterations; it++) {
  const base = git(["rev-parse", "HEAD"]), before = score(reviewOf(ROOT)) ?? { total: Infinity, per: {}, pass: false };
  console.log(`\n=== iteration ${it} from ${base.slice(0, 7)}: baseline majors+blockers ${fmt(before)}`);
  if (before.pass) { console.log("baseline passes; done"); break; }

  // 1. every lane works its whole area at once, in parallel
  const work = await Promise.all(lanes.map(async (lane) => {
    const wt = prepare(lane, base), a = AREAS[lane];
    const q = `You are the ${lane} lane on the ${scene} scene, working in this repo copy; other lanes work other areas in parallel and are merged after. Your area: ${a.area}\nFirst fix every item in scenes/${scene}/dawid.md that falls in your area: those are Dawid's own findings and each is a blocker. Then fix EVERY finding in your area in .anim/${scene}/out/review.md, not just the top few, biggest first. Change only ${a.files} unless a fix truly needs another file. Use the repo's tools (kit/roles/scene-builder.md lists them) and check your work with anim shoot, anim look, anim physics and anim timing. Do NOT start anim review: the lanes are reviewed together after. When done, commit your changes with git in this repo copy, and answer with what you fixed, what you could not, and why.`;
    const t0 = Date.now();
    const r = await sh(process.execPath, [path.join(ROOT, "tools/kit-ask.mjs"), "--backend", o.backend ?? "claude", "--lane", `${scene}-${lane}`, "--dir", wt, ...(it > 1 ? ["--continue"] : []), q], wt);
    try { git(["add", "-A"], wt); try { git(["reset", "-q", "node_modules"], wt); } catch {} git(["commit", "-qm", `${scene} ${lane} lane, iteration ${it}`], wt); } catch {}
    console.log(`--- ${lane} lane finished in ${Math.round((Date.now() - t0) / 60000)} min`);
    return { lane, wt, answer: r.out.trim() };
  }));

  // 2. quick measured checks per lane (seconds, not a full review); the full review is done once, on the merge
  for (const w of work) {
    const ph = await sh(process.execPath, [path.join(ROOT, "tools/anim.mjs"), "physics", scene], w.wt);
    w.checks = ph.out.trim().split("\n").pop();
    w.score = { total: 0, per: {} };
    console.log(`--- ${w.lane} physics: ${w.checks}`);
  }
  const better = work;
  // 3. merge the lanes that improved, best first; conflicts go to the first lane's investigator
  const merged = [];
  for (const w of better) {
    try { git(["merge", "--no-edit", "-m", `${scene}: merge ${w.lane} lane, iteration ${it}`, `lanes/${scene}/${w.lane}`]); merged.push(w.lane); }
    catch {
      const files = git(["diff", "--name-only", "--diff-filter=U"]);
      const r = await sh(process.execPath, [path.join(ROOT, "tools/kit-ask.mjs"), "--backend", o.backend ?? "claude", "--lane", `${scene}-${w.lane}`, "--dir", ROOT, "--continue", `Your ${w.lane} lane is being merged into the main copy (${ROOT}) and conflicts with the other lanes in: ${files}. Resolve the conflicts so both sides' fixes are kept, check that node tools/anim.mjs shoot ${scene} -t 2.5 -s 640x360 prints no pageerror, then finish the merge with git add and git commit --no-edit.`], ROOT);
      if (git(["diff", "--name-only", "--diff-filter=U"])) { git(["merge", "--abort"]); console.log(`could not merge ${w.lane}: ${r.out.slice(-300)}`); }
      else merged.push(w.lane + " (conflicts resolved)");
    }
  }
  if (merged.length) await review(ROOT);
  const after = score(reviewOf(ROOT));
  fs.mkdirSync(path.join(ROOT, "scenes", scene, "reviews"), { recursive: true });
  fs.copyFileSync(reviewOf(ROOT), path.join(ROOT, "scenes", scene, "reviews", `lanes-${it}-merged-review.md`));

  const report = [`# ${scene}, lanes iteration ${it}`, "", `baseline ${base.slice(0, 7)}: ${fmt(before)}`, "",
    "| lane | physics after its work | merged |", "|---|---|---|",
    ...work.map((w) => `| ${w.lane} | ${w.checks} | ${merged.some((m) => m.startsWith(w.lane)) ? "yes" : "no"} |`), "",
    `merged result: ${fmt(after)}`, "", ...work.flatMap((w) => [`## ${w.lane} lane said`, "", w.answer.slice(-3000), ""])].join("\n");
  const rf = path.join(ROOT, ".anim", scene, "lanes", `iteration-${it}.md`); fs.writeFileSync(rf, report);
  git(["add", "-A", `scenes/${scene}`]); try { git(["commit", "-qm", `${scene}: lanes iteration ${it}, ${fmt(after)}`]); } catch {}
  console.log(report.split("\n## ")[0]);
  if (!merged.length) { console.log("STOP: no lane improved on the baseline; fix the kit"); break; }
  const open = execFileSync(process.execPath, [path.join(ROOT, "tools/anim.mjs"), "dawid", scene], { cwd: ROOT, encoding: "utf8" }).trim();
  console.log(open);
  if (after.pass && /all fixed/.test(open)) { console.log("PASS and every one of Dawid's items fixed"); break; }
}
