import { createRequire } from "module";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
const [,, url, out, w, h] = process.argv;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on("console", m => console.log(m.text())); p.on("pageerror", e => console.log("err", e.message));
await p.goto(url); await p.waitForFunction(() => window.__done, null, { timeout: 60000 }); await p.screenshot({ path: out }); await b.close();
