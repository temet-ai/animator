import { createRequire } from "module";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto("http://127.0.0.1:8762/index.html?rec&w=320&h=180");
await page.waitForFunction(() => window.__done);
const r = await page.evaluate(() => { let worst = 0, at = 0, n = 0, calls = 0, tri = 0;
  for (let t = 0; t < window.__LOOP; t += 0.05) { window.__render(t); const s = window.__stage.stats(); window.__slide = s.slide; if (s.clampedBy > 0) n++; if (s.clampedBy > worst) { worst = s.clampedBy; at = t; } calls = s.calls; tri = s.triangles; }
  return { slideRatio: window.__slide, by: window.__stage.stats().slideBy, calls, tri }; });
console.log(JSON.stringify(r));
await browser.close();
