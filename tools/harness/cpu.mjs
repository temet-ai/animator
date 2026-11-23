import { createRequire } from "module";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
const [,, w, h, throttle, small] = process.argv;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", args: ["--use-angle=vulkan","--enable-features=Vulkan","--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h } });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await page.goto("http://127.0.0.1:8762/index.html?rec&w=" + w + "&h=" + h + (small ? "&small" : ""));
await page.waitForFunction(() => window.__done);
await page.evaluate(() => { for (let i = 0; i < 30; i++) window.__render(i * 0.03); });
await cdp.send("Emulation.setCPUThrottlingRate", { rate: +throttle });
const r = await page.evaluate(() => { const ts = []; for (let i = 0; i < 300; i++) { const a = performance.now(); window.__render(20 + i / 60); ts.push(performance.now() - a); }
  ts.sort((a, b) => a - b); const s = window.__stage.stats(); return { meanMs: +(ts.reduce((a, b) => a + b) / ts.length).toFixed(2), p95: +ts[Math.floor(ts.length * .95)].toFixed(2), calls: s.calls, tris: s.triangles }; });
console.log(JSON.stringify({ w, h, throttle, small: !!small, ...r }));
await browser.close();
