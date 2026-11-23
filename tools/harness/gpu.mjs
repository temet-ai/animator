import { createRequire } from "module";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
const [,, url, out] = process.argv;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", args: ["--use-angle=vulkan","--enable-features=Vulkan","--ignore-gpu-blocklist","--enable-gpu"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on("console", m => console.log("console", m.type(), m.text().slice(0, 300)));
p.on("pageerror", e => console.log("pageerror", e.message));
await p.goto(url, { waitUntil: "networkidle" });
for (const t of [1500, 4000]) { await p.waitForTimeout(t); await p.screenshot({ path: out + "-" + t + ".png", clip: { x: 330, y: 290, width: 760, height: 440 } }); }
console.log(await p.evaluate(() => document.querySelector(".stage-cover")?.dataset.status));
await b.close();
