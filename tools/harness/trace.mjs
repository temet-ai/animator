import { createRequire } from "module";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.goto("http://127.0.0.1:8762/index.html?rec&w=320&h=180"); await p.waitForFunction(() => window.__done);
const rows = await p.evaluate(() => { const out = []; for (let k = 0; k < 24; k++) { const t = 10 + k * 0.04; window.__render(t); out.push(t.toFixed(2) + " " + JSON.stringify(window.__stage.feet()[0])); } return out; });
console.log(rows.join("\n")); await b.close();
