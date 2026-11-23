import { createRequire } from "module";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
// node page.mjs url outprefix [w h ...]   env: QS (query), REDUCED=1, NOGL=1
const [,, url, out, ...sizes] = process.argv;
const args = process.env.NOGL ? ["--disable-gpu","--disable-webgl","--disable-3d-apis"] : ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", args });
for (let i = 0; i < sizes.length; i += 2) {
  const w = +sizes[i], h = +sizes[i+1];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1, reducedMotion: process.env.REDUCED ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  page.on("pageerror", e => console.log("pageerror:", e.message));
  page.on("console", m => { if (m.type() === "error") console.log("console:", m.text()); });
  await page.goto(url + (process.env.QS || ""), { waitUntil: "networkidle" });
  const st = await page.waitForFunction(() => document.querySelector(".stage-cover")?.dataset.status, null, { timeout: 60000 }).then(h => h.jsonValue());
  if (!process.env.REDUCED && !process.env.NOGL) await page.waitForFunction(() => document.querySelector(".stage-cover")?.dataset.status === "live", null, { timeout: 60000 }).catch(() => console.log("never live"));
  await page.waitForTimeout(+(process.env.WAIT || 800));
  const status = await page.evaluate(() => document.querySelector(".stage-cover")?.dataset.status);
  await page.screenshot({ path: `${out}-${w}.png` });
  console.log(`${out}-${w}.png`, status);
  await ctx.close();
}
await browser.close();
