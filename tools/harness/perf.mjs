import { createRequire } from "module";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
// node perf.mjs url w h throttle  env: GL=gpu|swiftshader
const [,, url, w, h, throttle] = process.argv;
const args = process.env.GL === "swiftshader" ? ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] : ["--use-angle=vulkan","--enable-features=Vulkan","--ignore-gpu-blocklist","--enable-gpu"];
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", args, headless: true });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +w < 500 ? 3 : 1 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForFunction(() => document.querySelector(".stage-cover")?.dataset.status === "live", null, { timeout: 60000 });
const gl = await page.evaluate(() => { const c = document.createElement("canvas").getContext("webgl2"); const e = c.getExtension("WEBGL_debug_renderer_info"); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; });
await cdp.send("Emulation.setCPUThrottlingRate", { rate: +throttle });
await page.waitForTimeout(1500);
const r = await page.evaluate(() => new Promise((res) => {
  const ts = []; let last = performance.now();
  const f = (now) => { ts.push(now - last); last = now; if (ts.length < 240) requestAnimationFrame(f); else {
    ts.shift(); ts.sort((a, b) => a - b); const mean = ts.reduce((a, b) => a + b, 0) / ts.length;
    res({ meanMs: +mean.toFixed(1), p50: +ts[ts.length >> 1].toFixed(1), p95: +ts[Math.floor(ts.length * 0.95)].toFixed(1), fps: +(1000 / mean).toFixed(1) }); } };
  requestAnimationFrame(f); }));
// CPU cost of one scene frame (JS + GL command submission), measured inside the page's own loop
const canvas = await page.evaluate(() => { const c = document.querySelector(".stage-cover-canvas"); return c.width + "x" + c.height; });
console.log(JSON.stringify({ w, h, throttle, gl, canvas, ...r }));
await browser.close();
