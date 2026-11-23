import { createRequire } from "module";
const require = createRequire("/home/unit/.npm/_npx/381cec31605a419a/node_modules/");
const { chromium } = require("playwright");
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable" });
const p = await b.newPage(); p.on("pageerror", e => console.log(e.message));
await p.goto("http://127.0.0.1:8762/probe.html"); await p.waitForFunction(() => window.__done, null, { timeout: 30000 });
console.log(await p.evaluate(() => window.__out)); await b.close();
