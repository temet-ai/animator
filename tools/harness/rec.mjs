import { createRequire } from "module";
import { execFileSync } from "child_process";
import fs from "fs";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
// node rec.mjs out.mp4 w h from seconds fps [viewJSON]
const [,, out, w, h, from, secs, fps, view] = process.argv;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.on("pageerror", e => console.log("pageerror:", e.message));
await page.goto("http://127.0.0.1:8762/index.html?rec&w=" + w + "&h=" + h + (view ? "&view=" + encodeURIComponent(view) : "") + (process.env.SMALL ? "&small" : ""));
await page.waitForFunction(() => window.__done);
const dir = out + ".frames"; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const n = Math.round(+secs * +fps);
for (let i = 0; i < n; i++) {
  await page.evaluate((t) => window.__render(t), +from + i / +fps);
  await page.screenshot({ path: dir + "/" + String(i).padStart(5, "0") + ".png" });
}
await browser.close();
execFileSync("ffmpeg", ["-loglevel","error","-y","-framerate", fps, "-i", dir + "/%05d.png", "-c:v","libx264","-pix_fmt","yuv420p","-crf","20", out]);
console.log(out, n, "frames");
