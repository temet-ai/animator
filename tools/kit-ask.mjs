#!/usr/bin/env node
// Ask the animator kit, as `ask-kit ask` does, with what lanes need:
//   --lane NAME   the investigator's own session (ASK_KIT_SESSION), so --continue finds it
//                 even from another process, and lanes don't share one
//   --dir PATH    the repo copy (a lane's worktree) the kit reads and edits (ANIMATOR_DIR)
//   --continue    follow up with the lane's investigator, which keeps what it read and did
//   --timeout S   up to 900 s (ask-kit's shell limit is 300)
// node tools/kit-ask.mjs --lane look --dir .lanes/look [--continue] "question"
import { parseArgs } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: {
  lane: { type: "string" }, dir: { type: "string" }, continue: { type: "boolean" }, timeout: { type: "string" }, backend: { type: "string" } } });
const base = path.join(process.env.HOME, ".claude/plugins/cache/temet-ai/ask-kit");
const ROOT = path.join(base, fs.readdirSync(base).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop());
const sdk = (p) => import(pathToFileURL(path.join(ROOT, "node_modules/@modelcontextprotocol/sdk/dist/esm", p)).href);
const { Client } = await sdk("client/index.js");
const { StdioClientTransport } = await sdk("client/stdio.js");
const env = { ...process.env, ASK_KIT_SESSION: `animator-${o.lane ?? "main"}` };
if (o.dir) env.ANIMATOR_DIR = path.resolve(o.dir);
const client = new Client({ name: "animator-lanes", version: "0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(ROOT, "bin/ask-kit.mjs"), "serve", "--domain", "animator"], env, stderr: "ignore" }));
const timeoutSeconds = Math.min(900, Number(o.timeout ?? 900));
const out = await client.callTool({ name: "ask", arguments: { question: positionals.join(" "), early: false, act: true, backend: o.backend ?? "claude", timeoutSeconds, ...(o.continue ? { continue: true } : {}) } }, undefined, { timeout: timeoutSeconds * 1000 + 60_000 });
console.log(out.content.map((c) => c.text).join("\n"));
await client.close();
