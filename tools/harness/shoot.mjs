import { createRequire } from "module";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
const [,, out, w, h, ...times] = process.argv;
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome-stable", args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.on("console", m => { if (m.type() === "error" || m.type()==="warning") console.log("console:", m.text()); });
page.on("pageerror", e => console.log("pageerror:", e.message));
for (const t of times) {
  await page.goto("http://127.0.0.1:8762/index.html?w=" + w + "&h=" + h + "&t=" + t + (process.env.SMALL ? "&small" : ""));
  await page.waitForFunction(() => window.__done, null, { timeout: 30000 });
  await page.screenshot({ path: out + "-" + t + ".png" });
  console.log(out + "-" + t + ".png");
}
await browser.close();
